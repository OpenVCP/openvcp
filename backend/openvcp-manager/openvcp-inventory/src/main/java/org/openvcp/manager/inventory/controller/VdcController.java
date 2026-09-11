package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.VdcEntity;
import org.openvcp.manager.database.repository.VdcRepository;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Virtual Data Centers: logical organization of infrastructure
 * (Datacenter / Cluster / Hosts), persisted in PostgreSQL.
 */
@RestController
@RequestMapping("/api/v1/vdcs")
public class VdcController {

    private final VdcRepository repository;
    private final TelemetryService telemetry;
    private final IncusClient incus;
    private final ObjectMapper mapper = new ObjectMapper();

    public VdcController(VdcRepository repository, TelemetryService telemetry, IncusClient incus) {
        this.repository = repository;
        this.telemetry = telemetry;
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(VdcController::toDto).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) {
        VdcEntity entity = new VdcEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setTenant((String) body.get("tenant"));
        entity.setDatacenter((String) body.get("datacenter"));
        entity.setClusterName((String) body.get("cluster"));
        entity.setCpuCores(body.get("cpuCores") != null ? ((Number) body.get("cpuCores")).intValue() : 0);
        entity.setMemoryBytes(body.get("memoryBytes") != null ? ((Number) body.get("memoryBytes")).longValue() : 0);
        entity.setStorageBytes(body.get("storageBytes") != null ? ((Number) body.get("storageBytes")).longValue() : 0);
        entity.setStatus("active");
        repository.save(entity);

        String name = entity.getName();
        telemetry.task("vdc.create", "success", 100, name, "vdc");
        telemetry.event("vdc", "info", "openvcp-manager", "VDC created: " + name, name);
        telemetry.audit("openvcp", "create-vdc", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Create VDC " + name);

        return Map.of("message", "VDC created");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        repository.findById(id).ifPresent(entity -> {
            if (body.get("name") != null) entity.setName((String) body.get("name"));
            if (body.get("description") != null) entity.setDescription((String) body.get("description"));
            if (body.get("tenant") != null) entity.setTenant((String) body.get("tenant"));
            if (body.get("datacenter") != null) entity.setDatacenter((String) body.get("datacenter"));
            if (body.get("cluster") != null) entity.setClusterName((String) body.get("cluster"));
            if (body.get("cpuCores") != null) entity.setCpuCores(((Number) body.get("cpuCores")).intValue());
            if (body.get("memoryBytes") != null) entity.setMemoryBytes(((Number) body.get("memoryBytes")).longValue());
            if (body.get("storageBytes") != null) entity.setStorageBytes(((Number) body.get("storageBytes")).longValue());
            if (body.get("status") != null) entity.setStatus((String) body.get("status"));
            repository.save(entity);
            telemetry.event("vdc", "info", "openvcp-manager", "VDC updated: " + entity.getName(), entity.getName());
            telemetry.audit("openvcp", "update-vdc", entity.getName(), "success");
            telemetry.log("INFO", "openvcp-manager", "Update VDC " + entity.getName());
        });
        return Map.of("message", "VDC updated");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.findById(id).ifPresent(e -> {
            repository.delete(e);
            telemetry.event("vdc", "warning", "openvcp-manager", "VDC deleted: " + e.getName(), e.getName());
            telemetry.audit("openvcp", "delete-vdc", e.getName(), "success");
            telemetry.log("WARN", "openvcp-manager", "Delete VDC " + e.getName());
        });
        return Map.of("message", "VDC deleted");
    }

    private static Map<String, Object> toDto(VdcEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("tenant", e.getTenant());
        m.put("datacenter", e.getDatacenter());
        m.put("cluster", e.getClusterName());
        m.put("cpuCores", e.getCpuCores());
        m.put("memoryBytes", e.getMemoryBytes());
        m.put("storageBytes", e.getStorageBytes());
        m.put("cpuCoresUsed", e.getCpuCoresUsed());
        m.put("memoryBytesUsed", e.getMemoryBytesUsed());
        m.put("storageBytesUsed", e.getStorageBytesUsed());
        m.put("status", e.getStatus());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }

    @PostMapping("/{id}/recalculate")
    @Transactional
    public Map<String, Object> recalculate(@PathVariable("id") UUID id) throws Exception {
        var entityOpt = repository.findById(id);
        if (entityOpt.isEmpty()) {
            throw new IllegalArgumentException("VDC not found");
        }
        VdcEntity entity = entityOpt.get();

        String clusterName = entity.getClusterName();
        if (clusterName == null || clusterName.isBlank()) {
            return Map.of("message", "VDC has no cluster assigned");
        }

        // Get all instances from Incus
        JsonNode urls = incus.metadata("/1.0/instances");
        int cpuUsed = 0;
        long memUsed = 0L;
        long storageUsed = 0L;

        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode inst = incus.metadata("/1.0/instances/" + name);
            String type = inst.path("type").asText("container");
            String location = inst.path("location").asText("");

            // Only count instances in the VDC's cluster
            if (!clusterName.equals(location)) {
                continue;
            }

            JsonNode state = inst.path("state");
            JsonNode resources = state.path("resources");

            // CPU cores used (sum of CPU limits or actual usage)
            if (resources.has("cpu")) {
                cpuUsed += resources.path("cpu").path("cores").asInt(0);
            }

            // Memory used
            if (resources.has("memory")) {
                memUsed += resources.path("memory").path("usage").asLong(0L);
            }

            // Storage used (root disk)
            if (resources.has("disks")) {
                for (JsonNode disk : resources.path("disks")) {
                    if ("root".equals(disk.path("device").asText(""))) {
                        storageUsed += disk.path("usage").asLong(0L);
                    }
                }
            }
        }

        entity.setCpuCoresUsed(cpuUsed);
        entity.setMemoryBytesUsed(memUsed);
        entity.setStorageBytesUsed(storageUsed);
        repository.save(entity);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "VDC usage recalculated");
        result.put("cpuCoresUsed", cpuUsed);
        result.put("memoryBytesUsed", memUsed);
        result.put("storageBytesUsed", storageUsed);
        return result;
    }
}
