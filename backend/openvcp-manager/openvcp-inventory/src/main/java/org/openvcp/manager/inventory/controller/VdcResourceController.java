package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.VdcEntity;
import org.openvcp.manager.database.repository.VdcRepository;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Per-VDC resources, implemented as dedicated Incus projects.
 *
 * <p>Each VDC owns an Incus project (named after the VDC) which isolates its
 * networks, instances (containers and virtual machines) and storage volumes.
 * Endpoints under {@code /api/v1/vdcs/{id}/...} operate inside that project,
 * so resources created by one VDC never leak into another. The project is
 * created lazily on the first resource operation.</p>
 */
@RestController
@RequestMapping("/api/v1/vdcs/{id}/project")
public class VdcResourceController {

    private final VdcRepository repository;
    private final IncusClient incus;
    private final TelemetryService telemetry;
    private final ObjectMapper mapper = new ObjectMapper();

    public VdcResourceController(VdcRepository repository, IncusClient incus, TelemetryService telemetry) {
        this.repository = repository;
        this.incus = incus;
        this.telemetry = telemetry;
    }

    private VdcEntity requireVdc(UUID id) {
        return repository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("VDC not found"));
    }

    private String projectName(VdcEntity vdc) {
        if (vdc.getProjectName() != null && !vdc.getProjectName().isBlank()) {
            return vdc.getProjectName();
        }
        String base = vdc.getName() == null ? "vdc" : vdc.getName().toLowerCase();
        base = base.replaceAll("[^a-z0-9-]", "-").replaceAll("-{2,}", "-").replaceAll("^-|-$", "");
        if (base.isBlank()) {
            base = "vdc";
        }
        return "vdc-" + base;
    }

    private String ensureProject(VdcEntity vdc) throws Exception {
        String name = projectName(vdc);
        try {
            incus.metadata("/1.0/projects/" + name);
        } catch (Exception ex) {
            // Share the host image store and default profiles so instances can
            // be created from any local image without copying them per project.
            // OVN is not available, so networks stay at server level.
            Map<String, String> config = new LinkedHashMap<>();
            config.put("features.images", "false");
            config.put("features.profiles", "false");
            config.put("features.storage.volumes", "true");
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("name", name);
            payload.put("description", "OpenVCP project for VDC " + vdc.getName());
            payload.put("config", config);
            incus.postAndWait("/1.0/projects", mapper.writeValueAsString(payload));

            vdc.setProjectName(name);
            vdc.setProjectStatus("provisioned");
            repository.save(vdc);
            telemetry.event("vdc", "info", "openvcp-manager",
                "Incus project created: " + name, vdc.getName());
            telemetry.audit("openvcp", "provision-vdc-project", name, "success");
        }
        if (vdc.getProjectStatus() == null || !"provisioned".equals(vdc.getProjectStatus())) {
            vdc.setProjectName(name);
            vdc.setProjectStatus("provisioned");
            repository.save(vdc);
        }
        return name;
    }

    /**
     * Selects the storage pool used for instance root devices inside a VDC
     * project. Prefers the host's {@code default} pool (the one backing the
     * openvcp-* appliances); falls back to the first pool Incus reports.
     */
    private String projectPool() throws Exception {
        String preferred = "default";
        try {
            JsonNode urls = incus.metadata("/1.0/storage-pools");
            String first = null;
            for (JsonNode u : urls) {
                String raw = u.asText();
                String pool = raw.substring(raw.lastIndexOf('/') + 1);
                if (pool.equals("default")) {
                    return pool;
                }
                if (first == null) {
                    first = pool;
                }
            }
            if (first != null) {
                preferred = first;
            }
        } catch (Exception ignore) {
            // fall back to the default pool name
        }
        return preferred;
    }

    /** Provision the Incus project backing this VDC. */
    @PostMapping
    public Map<String, Object> provision(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = ensureProject(vdc);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "Project ready");
        result.put("project", name);
        result.put("status", "provisioned");
        return result;
    }

    /**
     * Current project status and usage summary. The Incus project is the source
     * of truth: if it exists the status becomes {@code provisioned} (reconciling
     * the database), and if it is gone while the database says provisioned the
     * status is reset to {@code not_provisioned}. Missing projects never surface
     * a raw Incus 404 to the UI.
     */
    @GetMapping
    public Map<String, Object> status(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = projectName(vdc);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("project", name);

        boolean provisioned = "provisioned".equals(vdc.getProjectStatus());
        boolean exists = false;
        try {
            incus.metadata("/1.0/projects/" + name);
            exists = true;
        } catch (Exception ignore) {
            exists = false;
        }

        if (!provisioned && exists) {
            provisioned = true;
            vdc.setProjectName(name);
            vdc.setProjectStatus("provisioned");
            repository.save(vdc);
        } else if (provisioned && !exists) {
            provisioned = false;
            vdc.setProjectStatus("not_provisioned");
            vdc.setProjectName(null);
            repository.save(vdc);
        }

        result.put("status", provisioned ? "provisioned" : "not_provisioned");
        if (provisioned) {
            JsonNode project = incus.metadata("/1.0/projects/" + name);
            result.put("name", project.path("name").asText(name));
            result.put("description", project.path("description").asText(""));
            result.put("config", project.path("config"));
        } else {
            result.put("message", "Provision the VDC project to manage its resources");
        }
        return result;
    }

    /** Lists instances inside the VDC's project (containers + VMs). */
    @GetMapping("/instances")
    public Map<String, Object> instances(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = projectName(vdc);
        List<Map<String, Object>> result = new ArrayList<>();
        try {
            JsonNode urls = incus.metadata("/1.0/instances?project=" + name);
            for (JsonNode url : urls) {
                String raw = url.asText();
                String instName = raw.substring(raw.lastIndexOf('/') + 1);
                instName = instName.contains("?") ? instName.substring(0, instName.indexOf('?')) : instName;
                JsonNode inst = incus.metadata("/1.0/instances/" + instName + "?project=" + name);
                JsonNode state = incus.metadata("/1.0/instances/" + instName + "/state?project=" + name);
                String rawType = inst.path("type").asText("container");

                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", instName);
                item.put("name", instName);
                item.put("status", inst.path("status").asText("").toLowerCase());
                item.put("type", "virtual-machine".equals(rawType) ? "virtual-machine" : "container");
                item.put("cpu", inst.path("config").path("limits.cpu").asInt(1));
                item.put("memory", state.path("memory").path("usage").asLong(0));
                item.put("ip", extractIp(inst, state));
                item.put("project", name);
                result.add(item);
            }
        } catch (Exception ex) {
            if (vdc.getProjectStatus() == null || !"provisioned".equals(vdc.getProjectStatus())) {
                result.add(statusRow(name, "Provision the VDC project first"));
            } else {
                throw new IllegalArgumentException("Failed to list instances: " + ex.getMessage());
            }
        }
        return Map.of("data", result);
    }

    private Map<String, Object> statusRow(String project, String note) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", "");
        item.put("name", "");
        item.put("status", "unprovisioned");
        item.put("type", "");
        item.put("cpu", 0);
        item.put("memory", 0L);
        item.put("ip", "");
        item.put("project", project);
        item.put("note", note);
        return item;
    }

    /** Creates a container or VM inside the VDC's project. */
    @PostMapping("/instances")
    public Map<String, Object> createInstance(@PathVariable("id") UUID id,
                                              @RequestBody Map<String, Object> body) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Instance name is required");
        }
        String type = (String) body.getOrDefault("type", "container");
        String image = (String) body.getOrDefault("image", "images:rockylinux/10");
        boolean isFingerprint = image.matches("[0-9a-f]{64}");

        Map<String, Object> source = new LinkedHashMap<>();
        source.put("type", "image");
        // Projects inherit the default image store (features.images is off),
        // so aliases/fingerprints from the host are directly usable.
        source.put(isFingerprint ? "fingerprint" : "alias", image);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("type", type);
        payload.put("source", source);

        Map<String, Object> config = new LinkedHashMap<>();
        if (body.get("cpu") != null && !body.get("cpu").toString().isBlank()) {
            config.put("limits.cpu", body.get("cpu").toString());
        }
        if (body.get("memory") != null && !body.get("memory").toString().isBlank()) {
            config.put("limits.memory", body.get("memory").toString());
        }
        if (!config.isEmpty()) {
            payload.put("config", config);
        }

        Map<String, Object> devices = new LinkedHashMap<>();
        // A root device is mandatory: VDC projects have no default profile
        // (features.profiles is off), so without it Incus rejects the instance.
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("type", "disk");
        root.put("path", "/");
        root.put("pool", projectPool());
        if (body.get("disk") != null && !body.get("disk").toString().isBlank()) {
            root.put("size", body.get("disk").toString() + "GiB");
        }
        devices.put("root", root);
        if (body.get("network") != null && !body.get("network").toString().isBlank()) {
            Map<String, Object> eth0 = new LinkedHashMap<>();
            eth0.put("type", "nic");
            eth0.put("network", body.get("network").toString());
            if (body.get("ip") != null && !body.get("ip").toString().isBlank()) {
                eth0.put("ipv4.address", body.get("ip").toString());
            }
            devices.put("eth0", eth0);
        }
        if (!devices.isEmpty()) {
            payload.put("devices", devices);
        }

        try {
            incus.postAndWait("/1.0/instances?project=" + project, mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to create instance: " + ex.getMessage());
        }
        try {
            Map<String, Object> start = Map.of("action", "start");
            incus.putAndWait("/1.0/instances/" + name + "/state?project=" + project,
                mapper.writeValueAsString(start));
        } catch (Exception ignore) {
            // creation succeeded; starting is best-effort so the instance is usable
        }
        telemetry.task("vdc.instance.create", "success", 100, name, type);
        telemetry.event("vdc", "info", "openvcp-manager",
            "Instance created in " + project + ": " + name, vdc.getName());
        telemetry.audit("openvcp", "vdc-create-instance", vdc.getName() + "/" + name, "success");
        telemetry.log("INFO", "openvcp-manager", "Created " + type + " " + name + " in " + project);
        return Map.of("message", "Instance created", "project", project, "name", name);
    }

    /** Lists networks available inside the VDC's project. */
    @GetMapping("/networks")
    public Map<String, Object> networks(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = projectName(vdc);
        List<Map<String, Object>> result = new ArrayList<>();
        try {
            JsonNode urls = incus.metadata("/1.0/networks?project=" + name);
            for (JsonNode url : urls) {
                String raw = url.asText();
                String netName = raw.substring(raw.lastIndexOf('/') + 1);
                netName = netName.contains("?") ? netName.substring(0, netName.indexOf('?')) : netName;
                JsonNode net = incus.metadata("/1.0/networks/" + netName + "?project=" + name);
                JsonNode config = net.path("config");

                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", netName);
                item.put("name", netName);
                item.put("type", net.path("type").asText(""));
                item.put("cidr", config.path("ipv4.address").asText(""));
                item.put("gateway", config.path("ipv4.dhcp.gateway").asText("auto"));
                item.put("dns", config.has("dns.nameservers") ? config.get("dns.nameservers").asText("") : "");
                item.put("dhcp", config.path("ipv4.dhcp").asBoolean(true));
                item.put("nat", config.path("ipv4.nat").asBoolean(false));
                item.put("status", net.path("status").asText("").toLowerCase());
                item.put("project", name);
                result.add(item);
            }
        } catch (Exception ex) {
            if (vdc.getProjectStatus() == null || !"provisioned".equals(vdc.getProjectStatus())) {
                result.add(networkStatusRow(name));
            } else {
                throw new IllegalArgumentException("Failed to list networks: " + ex.getMessage());
            }
        }
        return Map.of("data", result);
    }

    private Map<String, Object> networkStatusRow(String project) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", "");
        item.put("name", "");
        item.put("type", "");
        item.put("cidr", "");
        item.put("gateway", "");
        item.put("dns", "");
        item.put("dhcp", false);
        item.put("nat", false);
        item.put("status", "unprovisioned");
        item.put("project", project);
        item.put("note", "Provision the VDC project first");
        return item;
    }

    /** Creates a managed network inside the VDC's project. */
    @PostMapping("/networks")
    public Map<String, Object> createNetwork(@PathVariable("id") UUID id,
                                             @RequestBody Map<String, Object> body) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        String name = body.get("name") == null ? "" : body.get("name").toString();
        if (name.isBlank()) {
            throw new IllegalArgumentException("Network name is required");
        }
        Map<String, String> config = new LinkedHashMap<>();
        if (body.get("ipv4Address") != null && !body.get("ipv4Address").toString().isBlank()) {
            config.put("ipv4.address", body.get("ipv4Address").toString());
            config.put("ipv4.nat", body.get("ipv4Nat") == null || Boolean.TRUE.equals(body.get("ipv4Nat"))
                ? "true" : "false");
            config.put("ipv4.dhcp", body.get("ipv4Dhcp") == null || Boolean.TRUE.equals(body.get("ipv4Dhcp"))
                ? "true" : "false");
        }
        if (body.get("ipv4Gateway") != null && !body.get("ipv4Gateway").toString().isBlank()) {
            config.put("ipv4.dhcp.gateway", body.get("ipv4Gateway").toString());
        }
        if (body.get("ipv4DhcpStart") != null && !body.get("ipv4DhcpStart").toString().isBlank()) {
            config.put("ipv4.dhcp.ranges",
                body.get("ipv4DhcpStart") + "-" + body.get("ipv4DhcpEnd"));
        }
        if (body.get("dns") != null && !body.get("dns").toString().isBlank()) {
            config.put("dns.nameservers", body.get("dns").toString());
        }
        if (body.get("bridgeDriver") != null && "openvswitch".equals(body.get("bridgeDriver").toString())) {
            config.put("bridge.driver", "openvswitch");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("type", "bridge");
        payload.put("description", "OpenVCP network for VDC " + vdc.getName());
        payload.put("config", config);

        try {
            incus.postAndWait("/1.0/networks?project=" + project, mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to create network: " + ex.getMessage());
        }
        telemetry.task("vdc.network.create", "success", 100, name, "network");
        telemetry.event("vdc", "info", "openvcp-manager",
            "Network created in " + project + ": " + name, vdc.getName());
        telemetry.audit("openvcp", "vdc-create-network", vdc.getName() + "/" + name, "success");
        return Map.of("message", "Network created", "project", project);
    }

    /** Performs an action on an instance (start, stop, restart). */
    @PostMapping("/instances/{name}/{action}")
    public Map<String, Object> instanceAction(@PathVariable("id") UUID id,
                                              @PathVariable("name") String instanceName,
                                              @PathVariable("action") String action) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        List<String> valid = List.of("start", "stop", "restart");
        if (!valid.contains(action)) {
            throw new IllegalArgumentException("Invalid action: " + action + ". Use start, stop, or restart");
        }
        Map<String, Object> payload = Map.of("action", action);
        incus.put("/1.0/instances/" + instanceName + "/state?project=" + project, mapper.writeValueAsString(payload));
        telemetry.event("vdc", "info", "openvcp-manager",
            "Instance " + action + ": " + instanceName + " in " + project, vdc.getName());
        telemetry.audit("openvcp", "vdc-instance-" + action, vdc.getName() + "/" + instanceName, "success");
        return Map.of("message", "Instance " + action + " started", "project", project);
    }

    /** Deletes an instance inside the VDC's project. */
    @DeleteMapping("/instances/{name}")
    public Map<String, Object> deleteInstance(@PathVariable("id") UUID id,
                                              @PathVariable("name") String instanceName) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        try {
            Map<String, Object> stop = Map.of("action", "stop", "force", true);
            incus.putAndWait("/1.0/instances/" + instanceName + "/state?project=" + project,
                mapper.writeValueAsString(stop));
        } catch (Exception ignored) {}
        try {
            incus.deleteAndWait("/1.0/instances/" + instanceName + "?project=" + project);
        } catch (Exception ex) {
            String msg = ex.getMessage();
            if (msg != null && msg.toLowerCase().contains("instance is running")) {
                throw new IllegalArgumentException(
                    "Cannot delete instance while it is running. Stop it first.");
            }
            throw new IllegalArgumentException("Failed to delete instance: " + msg);
        }
        telemetry.event("vdc", "warning", "openvcp-manager",
            "Instance deleted: " + instanceName + " in " + project, vdc.getName());
        telemetry.audit("openvcp", "vdc-delete-instance", vdc.getName() + "/" + instanceName, "success");
        return Map.of("message", "Instance deleted", "project", project);
    }

    /** Deletes a network inside the VDC's project (only if unused). */
    @DeleteMapping("/networks/{name}")
    public Map<String, Object> deleteNetwork(@PathVariable("id") UUID id,
                                              @PathVariable("name") String networkName) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        try {
            incus.deleteAndWait("/1.0/networks/" + networkName + "?project=" + project);
        } catch (Exception ex) {
            String msg = ex.getMessage();
            if (msg != null && msg.toLowerCase().contains("is currently in use")) {
                throw new IllegalArgumentException("Cannot delete network: it is in use. Disconnect instances first.");
            }
            throw new IllegalArgumentException("Failed to delete network: " + msg);
        }
        telemetry.event("vdc", "warning", "openvcp-manager",
            "Network deleted: " + networkName + " in " + project, vdc.getName());
        telemetry.audit("openvcp", "vdc-delete-network", vdc.getName() + "/" + networkName, "success");
        return Map.of("message", "Network deleted", "project", project);
    }

    /** Deletes the VDC's Incus project (only if empty). */
    @DeleteMapping
    public Map<String, Object> deleteProject(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = projectName(vdc);
        if (vdc.getProjectStatus() == null || !"provisioned".equals(vdc.getProjectStatus())) {
            return Map.of("message", "Project not provisioned");
        }
        try {
            incus.deleteAndWait("/1.0/projects/" + name);
        } catch (Exception ex) {
            String msg = ex.getMessage();
            if (msg == null) {
                throw new IllegalArgumentException("Failed to delete project");
            }
            if (msg.toLowerCase().contains("project has instances")) {
                throw new IllegalArgumentException(
                    "Cannot delete project: it still contains instances. Delete them first.");
            }
            if (msg.contains("\"error_code\":404")) {
                // Already gone; nothing to delete.
            } else {
                throw new IllegalArgumentException("Failed to delete project: " + msg);
            }
        }
        vdc.setProjectStatus("not_provisioned");
        vdc.setProjectName(null);
        repository.save(vdc);
        telemetry.event("vdc", "warning", "openvcp-manager",
            "Project deleted: " + name, vdc.getName());
        telemetry.audit("openvcp", "delete-vdc-project", name, "success");
        return Map.of("message", "Project deleted");
    }

    /**
     * Quota usage for the VDC. The tenant never sees physical resources: usage
     * is scanned inside its own Incus project and reported against the VDC's
     * allocations (CPU, memory, storage and network quota).
     */
    @GetMapping("/usage")
    public Map<String, Object> usage(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String name = projectName(vdc);
        boolean provisioned = "provisioned".equals(vdc.getProjectStatus());

        long cpuUsed = 0;
        long memUsed = 0;
        long netUsed = 0;
        long volCount = 0;
        long volBytes = 0;
        int containers = 0;
        int vms = 0;

        if (provisioned) {
            try {
                JsonNode urls = incus.metadata("/1.0/instances?project=" + name);
                for (JsonNode url : urls) {
                    String raw = url.asText();
                    String instName = raw.substring(raw.lastIndexOf('/') + 1);
                    instName = instName.contains("?") ? instName.substring(0, instName.indexOf('?')) : instName;
                    JsonNode inst = incus.metadata("/1.0/instances/" + instName + "?project=" + name);
                    cpuUsed += inst.path("config").path("limits.cpu").asInt(0);
                    String memLimit = inst.path("config").path("limits.memory").asText("");
                    if (!memLimit.isBlank()) {
                        memUsed += parseMemLimit(memLimit);
                    }
                    if ("virtual-machine".equals(inst.path("type").asText("container"))) {
                        vms++;
                    } else {
                        containers++;
                    }
                }
            } catch (Exception ignored) {
                // unprovisioned or mid-reconciliation; counts stay zero
            }

            try {
                JsonNode netUrls = incus.metadata("/1.0/networks?project=" + name);
                for (JsonNode n : netUrls) {
                    String raw = n.asText();
                    String netName = raw.substring(raw.lastIndexOf('/') + 1);
                    netName = netName.contains("?") ? netName.substring(0, netName.indexOf('?')) : netName;
                    JsonNode net = incus.metadata("/1.0/networks/" + netName + "?project=" + name);
                    if ("bridge".equals(net.path("type").asText(""))) {
                        netUsed++;
                    }
                }
            } catch (Exception ignored) {
            }

            try {
                String pool = knownPool();
                JsonNode volUrls = incus.metadata("/1.0/storage-pools/" + pool + "/volumes?project=" + name);
                for (JsonNode v : volUrls) {
                    String raw = v.asText();
                    String volName = raw.substring(raw.lastIndexOf('/') + 1);
                    if (volName.isBlank() || volName.startsWith("_")) {
                        continue;
                    }
                    volCount++;
                    try {
                        String detailUrl = raw.contains("/custom/")
                            ? raw
                            : "/1.0/storage-pools/" + pool + "/volumes/custom/" + volName + "?project=" + name;
                        JsonNode detail = incus.metadata(detailUrl);
                        String size = detail.path("config").path("size").asText("");
                        if (!size.isBlank()) {
                            volBytes += parseSize(size);
                        }
                    } catch (Exception ignored) {
                    }
                }
            } catch (Exception ignored) {
            }
        }

        vdc.setCpuCoresUsed((int) cpuUsed);
        vdc.setMemoryBytesUsed(memUsed);
        vdc.setStorageBytesUsed(volBytes);
        repository.save(vdc);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("provisioned", provisioned);
        result.put("containers", containers);
        result.put("vms", vms);
        result.put("cpu", Map.of("allocated", (long) Math.max(vdc.getCpuCores(), 0), "used", cpuUsed));
        result.put("memory", Map.of("allocated", Math.max(vdc.getMemoryBytes(), 0L), "used", memUsed));
        result.put("storage", Map.of("allocated", Math.max(vdc.getStorageBytes(), 0L), "used", volBytes, "volumes", volCount));
        result.put("networks", Map.of("allocated", 10L, "used", netUsed));
        return result;
    }

    /**
     * Creates the VDC's virtual router ("RT"), an LXC running FRR acting as the
     * edge gateway for the tenant's virtual networks (vCloud Director-style).
     * Only the router is exposed to the tenant — never the host's physical
     * networks. The router instance is named {@code rt-<vdc>}.
     */
    @PostMapping("/router")
    public Map<String, Object> createRouter(@PathVariable("id") UUID id) throws Exception {
        VdcEntity vdc = requireVdc(id);
        String project = ensureProject(vdc);
        String rtName = "rt-" + project;
        try {
            JsonNode existing = incus.metadata("/1.0/instances/" + rtName + "?project=" + project);
            JsonNode state = incus.metadata("/1.0/instances/" + rtName + "/state?project=" + project);
            return Map.of(
                "message", "RT router already exists",
                "name", rtName,
                "status", existing.path("status").asText("").toLowerCase(),
                "ip", extractIp(existing, state));
        } catch (Exception ignored) {
            // not created yet
        }

        String image = pickRouterImage();
        if (image == null) {
            throw new IllegalArgumentException(
                "No local image is available to create the RT router. Import a router template first.");
        }

        Map<String, Object> devices = new LinkedHashMap<>();
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("type", "disk");
        root.put("path", "/");
        root.put("pool", projectPool());
        devices.put("root", root);

        Map<String, Object> nic = new LinkedHashMap<>();
        nic.put("type", "nic");
        nic.put("name", "eth0");
        nic.put("network", "openvcpbr0");
        devices.put("eth0", nic);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", rtName);
        payload.put("type", "container");
        payload.put("description", "OpenVCP RT virtual router for VDC " + vdc.getName() + " (FRR edge gateway)");
        payload.put("source", Map.of("type", "image",
            image.matches("[0-9a-f]{64}") ? "fingerprint" : "alias", image));
        payload.put("config", Map.of(
            "user.openvcp.role", "rt",
            "limits.cpu", "1",
            "limits.memory", "256MiB"));
        payload.put("devices", devices);

        try {
            incus.postAndWait("/1.0/instances?project=" + project, mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to create RT router: " + ex.getMessage());
        }
        try {
            Map<String, Object> start = Map.of("action", "start");
            incus.putAndWait("/1.0/instances/" + rtName + "/state?project=" + project,
                mapper.writeValueAsString(start));
        } catch (Exception ignore) {
            // router created; starting is best-effort
        }
        String ip = "";
        try {
            // NICs need a few seconds to obtain an address via DHCP after boot.
            for (int attempt = 0; attempt < 10 && ip.isBlank(); attempt++) {
                if (attempt > 0) {
                    Thread.sleep(2000);
                }
                JsonNode state = incus.metadata("/1.0/instances/" + rtName + "/state?project=" + project);
                ip = extractIp(mapper.createObjectNode(), state);
            }
        } catch (Exception ignored) {
        }
        telemetry.event("vdc", "info", "openvcp-manager",
            "RT router created in " + project + ": " + rtName, vdc.getName());
        telemetry.audit("openvcp", "vdc-create-router", vdc.getName() + "/" + rtName, "success");
        return Map.of("message", "RT router created", "name", rtName,
            "status", "running", "ip", ip);
    }

    /** Chooses the lightest local container image for the RT router. */
    private String pickRouterImage() {
        try {
            JsonNode urls = incus.metadata("/1.0/images");
            List<String[]> candidates = new ArrayList<>();
            String first = null;
            for (JsonNode url : urls) {
                String fp = url.asText().substring(url.asText().lastIndexOf('/') + 1);
                JsonNode img;
                try {
                    img = incus.metadata("/1.0/images/" + fp);
                } catch (Exception ex) {
                    continue;
                }
                if (!"container".equals(img.path("type").asText("container"))) {
                    continue;
                }
                String alias = "";
                JsonNode aliases = img.path("aliases");
                if (aliases.isArray() && aliases.size() > 0) {
                    alias = aliases.get(0).path("name").asText("");
                }
                if (first == null) {
                    first = alias.isBlank() ? fp : alias;
                }
                if (!alias.isBlank()) {
                    candidates.add(new String[]{alias.toLowerCase(), alias});
                }
            }
            for (String preferred : List.of("ubuntu", "alpine", "debian", "rocky", "centos")) {
                for (String[] c : candidates) {
                    if (c[0].contains(preferred)) {
                        return c[1];
                    }
                }
            }
            return first;
        } catch (Exception ex) {
            return null;
        }
    }

    private String knownPool() throws Exception {
        String preferred = "default";
        try {
            JsonNode urls = incus.metadata("/1.0/storage-pools");
            String first = null;
            for (JsonNode u : urls) {
                String pool = u.asText().substring(u.asText().lastIndexOf('/') + 1);
                if (pool.equals("default")) {
                    return pool;
                }
                if (first == null) {
                    first = pool;
                }
            }
            if (first != null) {
                preferred = first;
            }
        } catch (Exception ignored) {
        }
        return preferred;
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

    private long parseSize(String value) {
        String v = value.trim().toLowerCase();
        try {
            if (v.endsWith("gib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024 * 1024 * 1024);
            }
            if (v.endsWith("tib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024L * 1024 * 1024 * 1024);
            }
            if (v.endsWith("mib")) {
                return (long) (Double.parseDouble(v.substring(0, v.length() - 3)) * 1024 * 1024);
            }
            long parsed = Long.parseLong(v.replaceAll("[^0-9]", ""));
            return parsed;
        } catch (Exception ex) {
            return 0;
        }
    }

    private String extractIp(JsonNode inst, JsonNode state) {
        JsonNode addrs = state.path("network").path("eth0").path("addresses");
        if (addrs.isArray()) {
            for (JsonNode addr : addrs) {
                if ("inet".equals(addr.path("family").asText())) {
                    return addr.path("address").asText();
                }
            }
        }
        JsonNode dev = inst.path("expanded_devices").path("eth0").path("ipv4.address");
        return dev.asText("");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}