package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.KubernetesClusterEntity;
import org.openvcp.manager.database.entity.KubernetesNodeEntity;
import org.openvcp.manager.database.entity.KubernetesNodePoolEntity;
import org.openvcp.manager.database.repository.KubernetesClusterRepository;
import org.openvcp.manager.database.repository.KubernetesNodePoolRepository;
import org.openvcp.manager.database.repository.KubernetesNodeRepository;
import org.openvcp.manager.inventory.config.KubernetesProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.net.InetAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class KubernetesProvisioningService {

    private static final Logger log = LoggerFactory.getLogger(KubernetesProvisioningService.class);

    private final KubernetesClusterRepository clusterRepository;
    private final KubernetesNodePoolRepository poolRepository;
    private final KubernetesNodeRepository nodeRepository;
    private final IncusClient incus;
    private final TelemetryService telemetry;
    private final KubernetesProperties props;
    private final ObjectMapper mapper = new ObjectMapper();
    private final ExecutorService executor;

    public KubernetesProvisioningService(KubernetesClusterRepository clusterRepository,
                                         KubernetesNodePoolRepository poolRepository,
                                         KubernetesNodeRepository nodeRepository,
                                         IncusClient incus,
                                         TelemetryService telemetry,
                                         KubernetesProperties props) {
        this.clusterRepository = clusterRepository;
        this.poolRepository = poolRepository;
        this.nodeRepository = nodeRepository;
        this.incus = incus;
        this.telemetry = telemetry;
        this.props = props;
        this.executor = Executors.newFixedThreadPool(2, r -> {
            Thread t = new Thread(r, "k3s-provisioner");
            t.setDaemon(true);
            return t;
        });
    }

    /**
     * Async entry point called by the controller. Schedules the provisioning run
     * and returns immediately so the API answers "provisioning started".
     */
    public Map<String, Object> provision(UUID clusterId) {
        executor.submit(() -> runProvision(clusterId));
        return Map.of("status", "provisioning", "message", "K3s provisioning started");
    }

    /**
     * Synchronous provisioning pipeline for testing/recovery. Runs the full flow.
     */
    @Transactional
    public void runProvision(UUID clusterId) {
        KubernetesClusterEntity cluster = clusterRepository.findById(clusterId)
            .orElseThrow(() -> new IllegalArgumentException("Cluster not found: " + clusterId));

        if (!"draft".equals(cluster.getStatus()) && !"error".equals(cluster.getStatus())) {
            log.warn("Cluster {} status {} not eligible for provisioning", clusterId, cluster.getStatus());
            return;
        }

        cluster.setStatus("provisioning");
        cluster.setError(null);
        clusterRepository.save(cluster);

        telemetry.task("kubernetes.cluster.provision", "running", 5, cluster.getName(), "kubernetes_cluster");
        telemetry.event("kubernetes", "info", "openvcp-manager", "Starting K3s provisioning for cluster: " + cluster.getName(), cluster.getName());

        try {
            List<KubernetesNodePoolEntity> pools = poolRepository.findByClusterId(clusterId);
            if (pools.isEmpty()) {
                throw new IllegalStateException("Cluster has no node pools defined");
            }

            String project = cluster.getProject() == null ? "default" : cluster.getProject();
            String network = cluster.getNetwork() == null ? props.getDefaultNetwork() : cluster.getNetwork();
            String storagePool = cluster.getStoragePool() == null ? "default" : cluster.getStoragePool();

            List<KubernetesNodeEntity> allNodes = nodeRepository.findByClusterId(clusterId);
            if (allNodes.isEmpty()) {
                allNodes = ensureNodeRecords(cluster, pools);
            }

            Map<KubernetesNodeEntity, String> nodeIpMap = allocateIps(allNodes, network, project);
            List<KubernetesNodeEntity> controlPlanes = allNodes.stream().filter(n -> n.isServer()).collect(Collectors.toList());
            List<KubernetesNodeEntity> workers = allNodes.stream().filter(n -> !n.isServer()).collect(Collectors.toList());

            if (controlPlanes.isEmpty()) {
                throw new IllegalStateException("No control-plane nodes defined for cluster " + cluster.getName());
            }

            for (KubernetesNodeEntity node : allNodes) {
                node.setStatus("provisioning");
                node.setServerAddress(nodeIpMap.get(node));
                node.setError(null);
                nodeRepository.save(node);
            }

            telemetry.task("kubernetes.cluster.provision", "running", 15, cluster.getName(), "kubernetes_cluster");

            createAndStartInstances(allNodes, cluster, project, network, storagePool);

            telemetry.task("kubernetes.cluster.provision", "running", 30, cluster.getName(), "kubernetes_cluster");

            pushArtifacts(allNodes, project);

            telemetry.task("kubernetes.cluster.provision", "running", 45, cluster.getName(), "kubernetes_cluster");

            String cpIp = nodeIpMap.get(controlPlanes.get(0));
            installControlPlane(controlPlanes.get(0), project, cpIp);

            telemetry.task("kubernetes.cluster.provision", "running", 65, cluster.getName(), "kubernetes_cluster");

            String token = fetchNodeToken(controlPlanes.get(0), project);

            telemetry.task("kubernetes.cluster.provision", "running", 75, cluster.getName(), "kubernetes_cluster");

            for (KubernetesNodeEntity worker : workers) {
                installWorker(worker, project, cpIp, token);
            }

            telemetry.task("kubernetes.cluster.provision", "running", 90, cluster.getName(), "kubernetes_cluster");

            waitForAllNodesReady(allNodes, project, cpIp);

            cluster.setStatus("ready");
            cluster.setNodeCount(allNodes.size());
            cluster.setClusterName(cluster.getName());
            cluster.setApiServerEndpoint("https://" + cpIp + ":6443");
            cluster.setVersion("v1.36.4+k3s1");
            clusterRepository.save(cluster);

            for (KubernetesNodeEntity node : allNodes) {
                node.setStatus("ready");
                node.setServerAddress(nodeIpMap.get(node));
                nodeRepository.save(node);
            }
            for (KubernetesNodePoolEntity pool : pools) {
                pool.setStatus("ready");
                poolRepository.save(pool);
            }

            telemetry.task("kubernetes.cluster.provision", "success", 100, cluster.getName(), "kubernetes_cluster");
            telemetry.event("kubernetes", "info", "openvcp-manager", "K3s provisioning completed for cluster: " + cluster.getName(), cluster.getName());
            telemetry.audit("openvcp", "provision-kubernetes-cluster", cluster.getName(), "success");
            log.info("K3s provisioning completed for cluster {}", cluster.getName());

        } catch (Exception ex) {
            String err = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getName();
            log.error("K3s provisioning failed for cluster {}: {}", cluster.getName(), err, ex);
            cluster.setStatus("error");
            cluster.setError(err.length() > 1000 ? err.substring(0, 1000) : err);
            clusterRepository.save(cluster);
            for (KubernetesNodeEntity node : nodeRepository.findByClusterId(clusterId)) {
                if (!"ready".equals(node.getStatus())) {
                    node.setStatus("error");
                    node.setError(err);
                    nodeRepository.save(node);
                }
            }
            telemetry.task("kubernetes.cluster.provision", "failed", 100, cluster.getName(), "kubernetes_cluster");
            telemetry.event("kubernetes", "error", "openvcp-manager", "K3s provisioning failed: " + err, cluster.getName());
            telemetry.audit("openvcp", "provision-kubernetes-cluster", cluster.getName(), "failed");
        }
    }

    private List<KubernetesNodeEntity> ensureNodeRecords(KubernetesClusterEntity cluster,
                                                         List<KubernetesNodePoolEntity> pools) {
        List<KubernetesNodeEntity> created = new ArrayList<>();
        int idx = 0;
        for (KubernetesNodePoolEntity pool : pools) {
            for (int i = 0; i < pool.getSizeDesired(); i++) {
                KubernetesNodeEntity node = new KubernetesNodeEntity();
                node.setClusterId(cluster.getId());
                node.setPoolId(pool.getId());
                String role = pool.getRole();
                node.setRole(role);
                String name = "k8s-" + cluster.getName() + "-" + role + String.format("%02d", idx + 1);
                node.setName(name);
                node.setIncusInstanceName(name);
                node.setServer("control-plane".equals(role));
                node.setStatus("pending");
                nodeRepository.save(node);
                created.add(node);
                idx++;
            }
        }
        return created;
    }

    private Map<KubernetesNodeEntity, String> allocateIps(List<KubernetesNodeEntity> nodes,
                                                          String network, String project) {
        Map<KubernetesNodeEntity, String> result = new HashMap<>();
        try {
            JsonNode leasesJson = incus.metadata("/1.0/networks/" + network + "/leases?project=" + project);
            Set<String> used = new HashSet<>();
            if (leasesJson.isArray()) {
                for (JsonNode lease : leasesJson) {
                    String addr = lease.path("address").asText("");
                    if (!addr.isBlank()) used.add(addr);
                }
            }
            String ipStart = props.getIpStart();
            int[] base = parseIp(ipStart);
            int allocated = 0;
            while (allocated < nodes.size()) {
                String candidate = formatIp(base);
                if (!used.contains(candidate)) {
                    result.put(nodes.get(allocated), candidate);
                    used.add(candidate);
                    allocated++;
                }
                incrementIp(base);
            }
        } catch (Exception ex) {
            log.warn("Failed to query leases for IP allocation, falling back to sequential: {}", ex.getMessage());
            int[] base = parseIp(props.getIpStart());
            for (KubernetesNodeEntity node : nodes) {
                result.put(node, formatIp(base));
                incrementIp(base);
            }
        }
        return result;
    }

    private void createAndStartInstances(List<KubernetesNodeEntity> nodes,
                                         KubernetesClusterEntity cluster,
                                         String project, String network, String storagePool) throws Exception {
        for (KubernetesNodeEntity node : nodes) {
            String instanceName = node.getIncusInstanceName();
            String poolName = "default";
            if (node.getPoolId() != null) {
                KubernetesNodePoolEntity pool = poolRepository.findById(node.getPoolId()).orElse(null);
                if (pool != null && pool.getImageAlias() != null && !pool.getImageAlias().isBlank()) {
                    poolName = pool.getImageAlias();
                }
            }
            String imageAlias = poolName.isBlank() ? props.getDefaultImage() : poolName;

            if (instanceExists(project, instanceName)) {
                log.info("Instance {} already exists in project {}, starting if stopped", instanceName, project);
                incus.putAndWait("/1.0/instances/" + instanceName + "/state?project=" + project,
                    "{\"action\":\"start\"}");
                waitForSystemReady(project, instanceName);
                continue;
            }

            Map<String, Object> source = new LinkedHashMap<>();
            source.put("type", "image");
            source.put("alias", imageAlias);

String rawLxc = "$'lxc.mount.auto = proc:rw sys:rw cgroup:rw\\nlxc.apparmor.profile = unconfined\\nlxc.cgroup2.devices.allow = a'";
            Map<String, Object> config = new LinkedHashMap<>();
            config.put("security.nesting", "true");
            config.put("security.privileged", "true");
            config.put("linux.kernel_modules", "overlay,br_netfilter,ip_tables,iptable_filter");
            config.put("raw.lxc", rawLxc);

            String ip = node.getServerAddress();

            Map<String, Object> devices = new LinkedHashMap<>();
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("type", "disk");
            root.put("path", "/");
            root.put("pool", storagePool);
            devices.put("root", root);

            Map<String, Object> eth0 = new LinkedHashMap<>();
            eth0.put("type", "nic");
            eth0.put("name", "eth0");
            eth0.put("network", network);
            if (ip != null && !ip.isBlank()) {
                eth0.put("ipv4.address", ip);
            }
            devices.put("eth0", eth0);

            Map<String, Object> kmsg = new LinkedHashMap<>();
            kmsg.put("type", "unix-char");
            kmsg.put("source", "/dev/kmsg");
            kmsg.put("path", "/dev/kmsg");
            kmsg.put("major", 1);
            kmsg.put("minor", 11);
            devices.put("kmsg", kmsg);

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("name", instanceName);
            payload.put("type", "container");
            payload.put("source", source);
            payload.put("config", config);
            payload.put("devices", devices);

            log.info("Creating Incus instance {} in project {}", instanceName, project);
            incus.postAndWait("/1.0/instances?project=" + project, mapper.writeValueAsString(payload));

            log.info("Starting instance {}", instanceName);
            incus.putAndWait("/1.0/instances/" + instanceName + "/state?project=" + project,
                "{\"action\":\"start\"}");

            waitForSystemReady(project, instanceName);
        }
    }

    private void waitForSystemReady(String project, String instanceName) throws Exception {
        int attempts = 0;
        int maxAttempts = 90;
        while (attempts < maxAttempts) {
            try {
                String out = incus.exec(project, instanceName,
                    List.of("bash", "-c", "systemctl is-system-running 2>/dev/null || echo starting"),
                    Map.of(), true);
                String trimmed = out.trim();
                if ("running".equals(trimmed) || "degraded".equals(trimmed)) {
                    log.debug("Instance {} systemd ready: {}", instanceName, trimmed);
                    return;
                }
            } catch (Exception ex) {
                log.debug("Systemd check failed for {}: {}", instanceName, ex.getMessage());
            }
            Thread.sleep(3000);
            attempts++;
        }
        throw new RuntimeException("Timed out waiting for systemd readiness on " + instanceName);
    }

    private void pushArtifacts(List<KubernetesNodeEntity> nodes, String project) throws Exception {
        Path k3sDir = Path.of(props.getK3sDir());
        byte[] k3sBinary = Files.readAllBytes(k3sDir.resolve("k3s"));
        byte[] installScript = Files.readAllBytes(k3sDir.resolve("k3s-install.sh"));
        byte[] airgapImages = Files.readAllBytes(k3sDir.resolve("k3s-airgap-images-amd64.tar.zst"));

        for (KubernetesNodeEntity node : nodes) {
            String instanceName = node.getIncusInstanceName();
            log.info("Pushing K3s artifacts to {}", instanceName);

            incus.exec(project, instanceName, List.of("mkdir", "-p", "/var/lib/rancher/k3s/agent/images"), Map.of());
            incus.exec(project, instanceName, List.of("mkdir", "-p", "/usr/local/bin"), Map.of());

            incus.uploadFile(project, instanceName, "/root/k3s", k3sBinary);
            incus.uploadFile(project, instanceName, "/root/install.sh", installScript);
            incus.uploadFile(project, instanceName, "/var/lib/rancher/k3s/agent/images/k3s-airgap-images-amd64.tar.zst", airgapImages);

            incus.exec(project, instanceName, List.of("chmod", "+x", "/root/k3s", "/root/install.sh"), Map.of());
            incus.exec(project, instanceName, List.of("install", "-m", "0755", "/root/k3s", "/usr/local/bin/k3s"), Map.of());
        }
    }

    private void installControlPlane(KubernetesNodeEntity cpNode, String project, String cpIp) throws Exception {
        String instanceName = cpNode.getIncusInstanceName();
        log.info("Installing K3s control-plane on {} ({})", instanceName, cpIp);

        Map<String, String> env = new HashMap<>();
        env.put("INSTALL_K3S_SKIP_DOWNLOAD", "true");
        env.put("INSTALL_K3S_SKIP_SELINUX_RBAC", "true");
        env.put("INSTALL_K3S_EXEC", "server --node-ip " + cpIp + " --disable traefik");

        incus.exec(project, instanceName, List.of("bash", "/root/install.sh"), env);

        waitForK3sActive(project, instanceName);
        waitForNodeReadyFromCp(project, instanceName, cpIp);
    }

    private void waitForK3sActive(String project, String instanceName) throws Exception {
        int attempts = 0;
        int maxAttempts = 60;
        while (attempts < maxAttempts) {
            try {
                String out = incus.exec(project, instanceName,
                    List.of("bash", "-lc", "systemctl is-active k3s"),
                    Map.of());
                if ("active".equals(out.trim())) {
                    log.debug("K3s service active on {}", instanceName);
                    return;
                }
            } catch (Exception ex) {
            }
            Thread.sleep(5000);
            attempts++;
        }
        throw new RuntimeException("Timed out waiting for K3s service to become active on " + instanceName);
    }

    private void waitForNodeReadyFromCp(String project, String cpInstance, String cpIp) throws Exception {
        int attempts = 0;
        int maxAttempts = 60;
        while (attempts < maxAttempts) {
            try {
                String out = incus.exec(project, cpInstance,
                    List.of("bash", "-lc", "/usr/local/bin/k3s kubectl get nodes -o jsonpath='{.items[*].status.conditions[?(@.type==\"Ready\")].status}'"),
                    Map.of());
                if (out.contains("True")) {
                    log.debug("Control-plane node Ready on {}", cpInstance);
                    return;
                }
            } catch (Exception ex) {
            }
            Thread.sleep(5000);
            attempts++;
        }
        throw new RuntimeException("Timed out waiting for control-plane node Ready on " + cpInstance);
    }

    private String fetchNodeToken(KubernetesNodeEntity cpNode, String project) throws Exception {
        String instanceName = cpNode.getIncusInstanceName();
        String token = incus.exec(project, instanceName,
            List.of("bash", "-lc", "cat /var/lib/rancher/k3s/server/node-token"),
            Map.of());
        if (token == null || token.trim().isEmpty()) {
            throw new RuntimeException("Failed to read K3s node token from " + instanceName);
        }
        log.info("Fetched K3s join token from control-plane {}", instanceName);
        return token.trim();
    }

    private void installWorker(KubernetesNodeEntity workerNode, String project, String cpIp, String token) throws Exception {
        String instanceName = workerNode.getIncusInstanceName();
        String workerIp = workerNode.getServerAddress();
        log.info("Installing K3s worker on {} ({})", instanceName, workerIp);

        Map<String, String> env = new HashMap<>();
        env.put("INSTALL_K3S_SKIP_DOWNLOAD", "true");
        env.put("INSTALL_K3S_SKIP_SELINUX_RBAC", "true");
        env.put("K3S_URL", "https://" + cpIp + ":6443");
        env.put("K3S_TOKEN", token);

        incus.exec(project, instanceName, List.of("bash", "/root/install.sh"), env);

        waitForNodeReadyFromCp(project, instanceName, cpIp);
    }

    private void waitForAllNodesReady(List<KubernetesNodeEntity> nodes, String project, String cpIp) throws Exception {
        String cpInstance = nodes.stream().filter(KubernetesNodeEntity::isServer).findFirst()
            .map(KubernetesNodeEntity::getIncusInstanceName)
            .orElseThrow(() -> new IllegalStateException("No control-plane node found"));

        int attempts = 0;
        int maxAttempts = 80;
        while (attempts < maxAttempts) {
            try {
                String out = incus.exec(project, cpInstance,
                    List.of("bash", "-lc", "/usr/local/bin/k3s kubectl get nodes -o jsonpath='{.items[*].status.conditions[?(@.type==\"Ready\")].status}'"),
                    Map.of());
                long readyCount = out.chars().filter(ch -> ch == 'T').count();
                if (readyCount >= nodes.size()) {
                    log.info("All {} nodes Ready in cluster", nodes.size());
                    return;
                }
            } catch (Exception ex) {
            }
            Thread.sleep(5000);
            attempts++;
        }
        throw new RuntimeException("Timed out waiting for all " + nodes.size() + " nodes to become Ready");
    }

    private boolean instanceExists(String project, String instanceName) {
        try {
            JsonNode meta = incus.metadata("/1.0/instances/" + instanceName + "?project=" + project);
            return meta != null && meta.path("status").isTextual();
        } catch (Exception ex) {
            return false;
        }
    }

    private int[] parseIp(String ip) {
        String[] parts = ip.split("\\.");
        int[] octets = new int[4];
        for (int i = 0; i < 4; i++) octets[i] = Integer.parseInt(parts[i]);
        return octets;
    }

    private void incrementIp(int[] octets) {
        for (int i = 3; i >= 0; i--) {
            if (octets[i] < 255) {
                octets[i]++;
                return;
            }
            octets[i] = 0;
        }
    }

    private String formatIp(int[] octets) {
        return octets[0] + "." + octets[1] + "." + octets[2] + "." + octets[3];
    }

    @PostConstruct
    public void recoverStartupState() {
        List<KubernetesClusterEntity> stuck = clusterRepository.findByStatus("provisioning");
        for (KubernetesClusterEntity c : stuck) {
            c.setStatus("error");
            c.setError("Provisioning interrupted by restart");
            clusterRepository.save(c);
            log.warn("Reset interrupted provisioning cluster {} to error", c.getName());
        }
    }
}