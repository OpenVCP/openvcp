package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.VdcEntity;
import org.openvcp.manager.database.repository.VdcRepository;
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
 * Virtual Data Centers: logical resource pools per tenant, persisted in
 * PostgreSQL (workloads use LXC on the host).
 */
@RestController
@RequestMapping("/api/v1/vdcs")
public class VdcController {

    private final VdcRepository repository;

    public VdcController(VdcRepository repository) {
        this.repository = repository;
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
        entity.setCpuCores(body.get("cpuCores") != null ? ((Number) body.get("cpuCores")).intValue() : 0);
        entity.setMemoryBytes(body.get("memoryBytes") != null ? ((Number) body.get("memoryBytes")).longValue() : 0);
        entity.setStorageBytes(body.get("storageBytes") != null ? ((Number) body.get("storageBytes")).longValue() : 0);
        entity.setStatus("active");
        repository.save(entity);
        return Map.of("message", "VDC created");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        repository.findById(id).ifPresent(entity -> {
            if (body.get("name") != null) entity.setName((String) body.get("name"));
            if (body.get("description") != null) entity.setDescription((String) body.get("description"));
            if (body.get("tenant") != null) entity.setTenant((String) body.get("tenant"));
            if (body.get("cpuCores") != null) entity.setCpuCores(((Number) body.get("cpuCores")).intValue());
            if (body.get("memoryBytes") != null) entity.setMemoryBytes(((Number) body.get("memoryBytes")).longValue());
            if (body.get("storageBytes") != null) entity.setStorageBytes(((Number) body.get("storageBytes")).longValue());
            if (body.get("status") != null) entity.setStatus((String) body.get("status"));
            repository.save(entity);
        });
        return Map.of("message", "VDC updated");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
        return Map.of("message", "VDC deleted");
    }

    private static Map<String, Object> toDto(VdcEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("tenant", e.getTenant());
        m.put("cpuCores", e.getCpuCores());
        m.put("memoryBytes", e.getMemoryBytes());
        m.put("storageBytes", e.getStorageBytes());
        m.put("status", e.getStatus());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }
}
