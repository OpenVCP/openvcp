package org.openvcp.manager.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.database.entity.KubernetesClusterEntity;
import org.openvcp.manager.database.entity.KubernetesNodeEntity;
import org.openvcp.manager.database.entity.KubernetesNodePoolEntity;
import org.openvcp.manager.database.repository.KubernetesClusterRepository;
import org.openvcp.manager.database.repository.KubernetesNodePoolRepository;
import org.openvcp.manager.database.repository.KubernetesNodeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kubernetes Platform Layer: care and feeding of Kubernetes clusters that run
 * on real Incus containers. This service is the source of state transitions for
 * the cluster lifecycle (create/provision/join/validate/ready/degrade/reconcile/
 * stop/start/delete). Actual K3s provisioning is Fase 6 (K3s); until it lands,
 * every provisioning action reports NOT_IMPLEMENTED instead of faking state.
 */
@Service
public class KubernetesClusterService {

    private final KubernetesClusterRepository clusterRepository;
    private final KubernetesNodePoolRepository poolRepository;
    private final KubernetesNodeRepository nodeRepository;
    private final IncusClient incus;
    private final TelemetryService telemetry;

    public KubernetesClusterService(KubernetesClusterRepository clusterRepository,
                                    KubernetesNodePoolRepository poolRepository,
                                    KubernetesNodeRepository nodeRepository,
                                    IncusClient incus,
                                    TelemetryService telemetry) {
        this.clusterRepository = clusterRepository;
        this.poolRepository = poolRepository;
        this.nodeRepository = nodeRepository;
        this.incus = incus;
        this.telemetry = telemetry;
    }

    public KubernetesClusterRepository repository() {
        return clusterRepository;
    }

    public List<KubernetesNodePoolEntity> pools(UUID clusterId) {
        return poolRepository.findByClusterId(clusterId);
    }

    public List<KubernetesNodeEntity> nodes(UUID clusterId) {
        return nodeRepository.findByClusterId(clusterId);
    }

    /** Node detail with the live Incus instance state merged in when reachable. */
    public Map<String, Object> nodeDto(KubernetesNodeEntity node) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", node.getId().toString());
        m.put("clusterId", node.getClusterId().toString());
        m.put("poolId", node.getPoolId() != null ? node.getPoolId().toString() : null);
        m.put("name", node.getName());
        m.put("incusInstanceName", node.getIncusInstanceName());
        m.put("role", node.getRole());
        m.put("status", node.getStatus());
        m.put("serverAddress", node.getServerAddress());
        m.put("isServer", node.isServer());
        m.put("error", node.getError());
        m.put("createdAt", node.getCreatedAt() != null ? node.getCreatedAt().toString() : "");

        try {
            String project = "default";
            if (node.getClusterId() != null) {
                clusterRepository.findById(node.getClusterId()).ifPresent(c -> {
                    Map<String, Object> inner = incusInstanceState(c.getProject(), node.getIncusInstanceName());
                    m.put("incus", inner);
                });
            }
        } catch (Exception ignored) {
        }
        return m;
    }

    private Map<String, Object> incusInstanceState(String project, String instance) {
        Map<String, Object> state = new LinkedHashMap<>();
        try {
            JsonNode meta = incus.metadata("/1.0/instances/" + instance + "?project=" + project);
            JsonNode s = incus.metadata("/1.0/instances/" + instance + "/state?project=" + project);
            state.put("status", meta.path("status").asText(""));
            state.put("running", meta.path("status_code").asInt(0) == 103);
            state.put("cpu", s.path("cpu").path("usage").asDouble(0.0));
            state.put("memoryBytes", s.path("memory").path("usage").asLong(0));
            state.put("lastStateUpdate", meta.path("last_used_at").asText(""));
        } catch (Exception ex) {
            state.put("status", "missing");
            state.put("error", ex.getMessage() != null ? ex.getMessage().substring(0, Math.min(ex.getMessage().length(), 200)) : "unavailable");
        }
        return state;
    }

    public Map<String, Object> poolDto(KubernetesNodePoolEntity pool) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", pool.getId().toString());
        m.put("clusterId", pool.getClusterId().toString());
        m.put("name", pool.getName());
        m.put("role", pool.getRole());
        m.put("sizeDesired", pool.getSizeDesired());
        m.put("cpuCores", pool.getCpuCores());
        m.put("memoryBytes", pool.getMemoryBytes());
        m.put("diskBytes", pool.getDiskBytes());
        m.put("imageAlias", pool.getImageAlias());
        m.put("status", pool.getStatus());
        m.put("createdAt", pool.getCreatedAt() != null ? pool.getCreatedAt().toString() : "");
        long nodes = nodeRepository.findByClusterIdAndPoolId(pool.getClusterId(), pool.getId()).stream()
            .filter(n -> "ready".equals(n.getStatus()))
            .count();
        m.put("nodesReady", nodes);
        return m;
    }

    public Map<String, Object> clusterDto(KubernetesClusterEntity c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId().toString());
        m.put("name", c.getName());
        m.put("description", c.getDescription());
        m.put("distribution", c.getDistribution());
        m.put("status", c.getStatus());
        m.put("version", c.getVersion());
        m.put("clusterName", c.getClusterName());
        m.put("zone", c.getZone());
        m.put("storagePool", c.getStoragePool());
        m.put("network", c.getNetwork());
        m.put("project", c.getProject());
        m.put("podCidr", c.getPodCidr());
        m.put("serviceCidr", c.getServiceCidr());
        m.put("apiServerEndpoint", c.getApiServerEndpoint());
        m.put("nodeCount", c.getNodeCount());
        m.put("error", c.getError());
        m.put("createdAt", c.getCreatedAt() != null ? c.getCreatedAt().toString() : "");
        m.put("updatedAt", c.getUpdatedAt() != null ? c.getUpdatedAt().toString() : "");

        List<Map<String, Object>> pools = pools(c.getId()).stream().map(this::poolDto).toList();
        m.put("nodePools", pools);
        int cp = 0;
        int w = 0;
        int cpReady = 0;
        int wReady = 0;
        List<Map<String, Object>> nodes = nodes(c.getId()).stream().map(this::nodeDto).toList();
        for (KubernetesNodeEntity n : nodes(c.getId())) {
            if ("control-plane".equals(n.getRole())) {
                cp++;
                if ("ready".equals(n.getStatus())) cpReady++;
            } else {
                w++;
                if ("ready".equals(n.getStatus())) wReady++;
            }
        }
        m.put("nodes", nodes);
        m.put("nodesReady", cpReady + wReady);
        m.put("controlPlaneTotal", cp);
        m.put("controlPlaneReady", cpReady);
        m.put("workerTotal", w);
        m.put("workerReady", wReady);
        return m;
    }

    public List<Map<String, Object>> list() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (KubernetesClusterEntity c : clusterRepository.findAll()) {
            result.add(clusterDto(c));
        }
        return result;
    }

    @Transactional
    public Map<String, Object> create(Map<String, Object> body) throws Exception {
        KubernetesClusterEntity e = new KubernetesClusterEntity();
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Cluster name is required");
        }
        e.setName(name);
        e.setDescription((String) body.get("description"));
        e.setDistribution(body.get("distribution") == null ? "K3S" : body.get("distribution").toString());
        if (body.get("clusterName") != null) e.setClusterName(body.get("clusterName").toString());
        if (body.get("zone") != null) e.setZone(body.get("zone").toString());
        if (body.get("storagePool") != null) e.setStoragePool(body.get("storagePool").toString());
        if (body.get("network") != null) e.setNetwork(body.get("network").toString());
        if (body.get("project") != null) e.setProject(body.get("project").toString());
        if (body.get("podCidr") != null) e.setPodCidr(body.get("podCidr").toString());
        if (body.get("serviceCidr") != null) e.setServiceCidr(body.get("serviceCidr").toString());
        if (body.get("version") != null) e.setVersion(body.get("version").toString());
        e.setStatus("draft");
        e.setNodeCount(0);
        clusterRepository.save(e);

        telemetry.task("kubernetes.cluster.create", "pending", 0, e.getName(), "kubernetes_cluster");
        telemetry.event("kubernetes", "info", "openvcp-manager", "Kubernetes cluster defined (draft): " + e.getName(), e.getName());
        telemetry.audit("openvcp", "create-kubernetes-cluster", e.getName(), "success");
        telemetry.log("INFO", "openvcp-manager", "Create Kubernetes cluster " + e.getName());
        return Map.of("message", "Kubernetes cluster created (draft)", "id", e.getId().toString());
    }

    @Transactional
    public KubernetesClusterEntity save(KubernetesClusterEntity entity) {
        return clusterRepository.save(entity);
    }

    @Transactional
    public void delete(UUID id) {
        clusterRepository.findById(id).ifPresent(e -> {
            clusterRepository.delete(e);
            telemetry.event("kubernetes", "warning", "openvcp-manager", "Kubernetes cluster deleted: " + e.getName(), e.getName());
            telemetry.audit("openvcp", "delete-kubernetes-cluster", e.getName(), "success");
            telemetry.log("WARN", "openvcp-manager", "Delete Kubernetes cluster " + e.getName());
        });
    }

    public KubernetesClusterEntity require(UUID id) {
        return clusterRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Kubernetes cluster not found"));
    }

    /** Creates a node pool under a cluster (definition only; provisioning is Fase 6). */
    @Transactional
    public Map<String, Object> createPool(UUID clusterId, Map<String, Object> body) {
        require(clusterId);
        KubernetesNodePoolEntity p = new KubernetesNodePoolEntity();
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Node pool name is required");
        }
        p.setClusterId(clusterId);
        p.setName(name);
        p.setRole(body.get("role") == null ? "worker" : body.get("role").toString());
        p.setSizeDesired(body.get("sizeDesired") == null ? 1 : ((Number) body.get("sizeDesired")).intValue());
        p.setCpuCores(body.get("cpuCores") == null ? 2 : ((Number) body.get("cpuCores")).intValue());
        p.setMemoryBytes(body.get("memoryBytes") == null ? 4294967296L : ((Number) body.get("memoryBytes")).longValue());
        p.setDiskBytes(body.get("diskBytes") == null ? 21474836480L : ((Number) body.get("diskBytes")).longValue());
        if (body.get("imageAlias") != null) p.setImageAlias(body.get("imageAlias").toString());
        p.setStatus("pending");
        poolRepository.save(p);
        telemetry.event("kubernetes", "info", "openvcp-manager", "Node pool defined: " + p.getName(), require(clusterId).getName());
        telemetry.audit("openvcp", "create-kubernetes-node-pool", p.getName(), "success");
        return Map.of("message", "Node pool created");
    }

    @Transactional
    public void deletePool(UUID poolId) {
        poolRepository.findById(poolId).ifPresent(p -> {
            poolRepository.delete(p);
            telemetry.audit("openvcp", "delete-kubernetes-node-pool", p.getName(), "success");
        });
    }

    /** Adds a node record (definition stage). */
    @Transactional
    public Map<String, Object> createNode(UUID clusterId, Map<String, Object> body) {
        KubernetesClusterEntity cluster = require(clusterId);
        KubernetesNodeEntity n = new KubernetesNodeEntity();
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Node name is required");
        }
        n.setClusterId(clusterId);
        UUID poolId = body.get("poolId") != null ? UUID.fromString(body.get("poolId").toString()) : null;
        if (poolId != null) {
            poolRepository.findById(poolId).ifPresent(p -> {
                n.setPoolId(p.getId());
                n.setRole(p.getRole());
            });
        }
        if (body.get("role") != null) n.setRole(body.get("role").toString());
        n.setName(name);
        n.setIncusInstanceName(body.get("incusInstanceName") == null ? name : body.get("incusInstanceName").toString());
        n.setServer("control-plane".equals(n.getRole()));
        n.setStatus("pending");
        nodeRepository.save(n);
        telemetry.event("kubernetes", "info", "openvcp-manager", "Node defined: " + n.getName(), cluster.getName());
        telemetry.audit("openvcp", "create-kubernetes-node", n.getName(), "success");
        return Map.of("message", "Kubernetes node created");
    }

    @Transactional
    public void deleteNode(UUID nodeId) {
        nodeRepository.findById(nodeId).ifPresent(n -> {
            nodeRepository.delete(n);
            telemetry.audit("openvcp", "delete-kubernetes-node", n.getName(), "success");
        });
    }
}