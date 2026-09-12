package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.database.entity.HostEntity;
import org.openvcp.manager.database.repository.ClusterRepository;
import org.openvcp.manager.database.repository.HostRepository;
import org.openvcp.manager.database.repository.VdcRepository;
import org.springframework.stereotype.Service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Live capacity & usage aggregation for the Resources pages. Data comes from
 * the real hypervisor (Incus /resources, per-instance limits across every
 * project) plus the persisted host/cluster/VDC metadata.
 */
@Service
public class ResourceAuditService {

    private final IncusClient incus;
    private final HostRepository hostRepository;
    private final ClusterRepository clusterRepository;
    private final VdcRepository vdcRepository;

    public ResourceAuditService(IncusClient incus,
                                HostRepository hostRepository,
                                ClusterRepository clusterRepository,
                                VdcRepository vdcRepository) {
        this.incus = incus;
        this.hostRepository = hostRepository;
        this.clusterRepository = clusterRepository;
        this.vdcRepository = vdcRepository;
    }

    public static class Usage {
        public long cpuCores = 0;
        public long memoryBytes = 0;
        public long containers = 0;
        public long vms = 0;
    }

    /** Sums configured limits of every instance in a project. */
    public Usage projectUsage(String project) {
        Usage usage = new Usage();
        try {
            JsonNode urls = incus.metadata("/1.0/instances?project=" + project);
            for (JsonNode url : urls) {
                String raw = url.asText();
                String name = raw.substring(raw.lastIndexOf('/') + 1);
                name = name.contains("?") ? name.substring(0, name.indexOf('?')) : name;
                JsonNode inst = incus.metadata("/1.0/instances/" + name + "?project=" + project);
                usage.cpuCores += inst.path("config").path("limits.cpu").asInt(0);
                String memLimit = inst.path("config").path("limits.memory").asText("");
                if (!memLimit.isBlank()) {
                    usage.memoryBytes += parseMemLimit(memLimit);
                }
                if ("virtual-machine".equals(inst.path("type").asText("container"))) {
                    usage.vms++;
                } else {
                    usage.containers++;
                }
            }
        } catch (Exception ignored) {
        }
        return usage;
    }

    /** Aggregated live usage across every Incus project. */
    public Usage totalUsage() throws Exception {
        Usage total = new Usage();
        for (String project : listProjects()) {
            Usage u = projectUsage(project);
            total.cpuCores += u.cpuCores;
            total.memoryBytes += u.memoryBytes;
            total.containers += u.containers;
            total.vms += u.vms;
        }
        return total;
    }

    /** Physical capacity reported by the hypervisor. */
    public Map<String, Object> serverResources() {
        Map<String, Object> result = new LinkedHashMap<>();
        try {
            JsonNode res = incus.metadata("/1.0/resources");
            result.put("cpuTotal", res.path("cpu").path("total").asLong(0));
            result.put("cpuUsed", res.path("cpu").path("used").asInt(0));
            result.put("memoryTotal", res.path("memory").path("total").asLong(0));
            result.put("memoryUsed", res.path("memory").path("used").asLong(0));
        } catch (Exception ex) {
            result.put("error", ex.getMessage());
        }
        return result;
    }

    /** Storage pools with live space, mirroring the Storage page. */
    public List<Map<String, Object>> storagePools() {
        List<Map<String, Object>> result = new ArrayList<>();
        try {
            JsonNode urls = incus.metadata("/1.0/storage-pools");
            for (JsonNode url : urls) {
                String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
                Map<String, Object> pool = new LinkedHashMap<>();
                pool.put("name", name);
                try {
                    JsonNode meta = incus.metadata("/1.0/storage-pools/" + name);
                    pool.put("driver", meta.path("driver").asText(""));
                    pool.put("status", meta.path("status").asText("").toLowerCase());
                } catch (Exception ignored) {
                }
                long total = 0;
                long used = 0;
                try {
                    JsonNode res = incus.metadata("/1.0/storage-pools/" + name + "/resources");
                    total = res.path("space").path("total").asLong(0);
                    used = res.path("space").path("used").asLong(0);
                } catch (Exception ignored) {
                }
                pool.put("totalBytes", total);
                pool.put("usedBytes", used);
                result.add(pool);
            }
        } catch (Exception ignored) {
        }
        return result;
    }

    /** Registered hosts grouped into compute pools (cluster buckets). */
    public List<Map<String, Object>> computePools() {
        List<Map<String, Object>> hosts = new ArrayList<>();
        for (HostEntity host : hostRepository.findAll()) {
            Map<String, Object> h = new LinkedHashMap<>();
            h.put("name", host.getName());
            h.put("zone", host.getZone());
            h.put("cpuCores", host.getCpuCores());
            h.put("cpuThreads", host.getCpuThreads());
            h.put("memoryBytes", host.getMemoryBytes());
            h.put("status", host.getStatus());
            hosts.add(h);
        }
        Map<String, Object> defaultPool = new LinkedHashMap<>();
        long totalCpu = hosts.stream().mapToLong(h -> (long) ((Number) h.get("cpuCores")).intValue()).sum();
        long totalMem = hosts.stream().mapToLong(h -> ((Number) h.get("memoryBytes")).longValue()).sum();
        defaultPool.put("name", "default");
        defaultPool.put("type", "compute");
        defaultPool.put("zone", "default");
        defaultPool.put("hosts", hosts.size());
        defaultPool.put("cpuCores", totalCpu);
        defaultPool.put("memoryBytes", totalMem);
        List<Map<String, Object>> pools = new ArrayList<>();
        pools.add(defaultPool);
        clusterRepository.findAll().forEach(cluster -> {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("name", cluster.getName());
            p.put("type", "compute");
            p.put("zone", cluster.getZone());
            p.put("hosts", 0);
            p.put("cpuCores", 0);
            p.put("memoryBytes", 0L);
            pools.add(p);
        });
        return pools;
    }

    /** Every instance name across every project (with type/status). */
    public List<Map<String, Object>> instances() throws Exception {
        List<Map<String, Object>> result = new ArrayList<>();
        for (String project : listProjects()) {
            try {
                JsonNode urls = incus.metadata("/1.0/instances?project=" + project);
                for (JsonNode url : urls) {
                    String raw = url.asText();
                    String name = raw.substring(raw.lastIndexOf('/') + 1);
                    name = name.contains("?") ? name.substring(0, name.indexOf('?')) : name;
                    JsonNode inst = incus.metadata("/1.0/instances/" + name + "?project=" + project);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", name);
                    item.put("project", project);
                    item.put("type", "virtual-machine".equals(inst.path("type").asText("container")) ? "vm" : "container");
                    item.put("status", inst.path("status").asText("").toLowerCase());
                    item.put("cpu", inst.path("config").path("limits.cpu").asInt(0));
                    String memLimit = inst.path("config").path("limits.memory").asText("");
                    item.put("memoryBytes", memLimit.isBlank() ? 0 : parseMemLimit(memLimit));
                    result.add(item);
                }
            } catch (Exception ignored) {
            }
        }
        return result;
    }

    /** Live IP inventory: every address found on every instance NIC. */
    public List<Map<String, Object>> ipInventory() throws Exception {
        List<Map<String, Object>> result = new ArrayList<>();
        for (String project : listProjects()) {
            try {
                JsonNode urls = incus.metadata("/1.0/instances?project=" + project);
                for (JsonNode url : urls) {
                    String raw = url.asText();
                    String name = raw.substring(raw.lastIndexOf('/') + 1);
                    name = name.contains("?") ? name.substring(0, name.indexOf('?')) : name;
                    JsonNode inst = incus.metadata("/1.0/instances/" + name + "?project=" + project);
                    String type = "virtual-machine".equals(inst.path("type").asText("container")) ? "vm" : "container";
                    JsonNode state;
                    try {
                        state = incus.metadata("/1.0/instances/" + name + "/state?project=" + project);
                    } catch (Exception ex) {
                        continue;
                    }
                    JsonNode networkNode = state.path("network");
                    if (networkNode.isObject()) {
                        Iterator<Map.Entry<String, JsonNode>> fields = networkNode.fields();
                        while (fields.hasNext()) {
                            Map.Entry<String, JsonNode> entry = fields.next();
                            JsonNode net = entry.getValue();
                            String hwaddr = net.path("hwaddr").asText("");
                            JsonNode addresses = net.path("addresses");
                            if (addresses.isArray()) {
                                for (JsonNode addr : addresses) {
                                    if ("inet".equals(addr.path("family").asText())) {
                                        Map<String, Object> item = new LinkedHashMap<>();
                                        item.put("ip", addr.path("address").asText());
                                        item.put("network", entry.getKey());
                                        item.put("mac", hwaddr);
                                        item.put("scope", addr.path("scope").asText(""));
                                        item.put("instance", name);
                                        item.put("project", project);
                                        item.put("type", type);
                                        item.put("status", inst.path("status").asText("").toLowerCase());
                                        result.add(item);
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }
        result.sort(Comparator.comparing(a -> (String) a.get("ip")));
        return result;
    }

    public String[] listProjects() throws Exception {
        List<String> projects = new ArrayList<>();
        projects.add("default");
        try {
            JsonNode urls = incus.metadata("/1.0/projects");
            for (JsonNode url : urls) {
                String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
                if (!"default".equals(name)) {
                    projects.add(name);
                }
            }
        } catch (Exception ignored) {
        }
        return projects.toArray(new String[0]);
    }

    public VdcRepository vdcRepository() {
        return vdcRepository;
    }

    private long parseMemLimit(String value) {
        String v = value.trim().toLowerCase();
        try {
            if (v.endsWith("gib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024 * 1024 * 1024);
            }
            if (v.endsWith("mib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024 * 1024);
            }
            if (v.endsWith("kib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024);
            }
            if (v.endsWith("b")) {
                return (long) Double.parseDouble(v.substring(0, v.length() - 1));
            }
            return Long.parseLong(v);
        } catch (Exception ex) {
            return 0;
        }
    }
}