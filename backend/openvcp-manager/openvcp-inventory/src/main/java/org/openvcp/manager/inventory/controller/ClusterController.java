package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.ClusterEntity;
import org.openvcp.manager.database.repository.ClusterRepository;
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
 * Compute clusters: groups of hosts joined around shared management,
 * persisted in PostgreSQL. A cluster belongs to an availability zone.
 */
@RestController
@RequestMapping("/api/v1/clusters")
public class ClusterController {

    private final ClusterRepository repository;
    private final TelemetryService telemetry;
    private final ObjectMapper mapper = new ObjectMapper();

    public ClusterController(ClusterRepository repository, TelemetryService telemetry) {
        this.repository = repository;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(this::toDto).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        ClusterEntity entity = new ClusterEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setZone((String) body.get("zone"));
        entity.setHosts(hostsToJson(body));
        entity.setStatus(body.get("status") == null ? "active" : body.get("status").toString());
        repository.save(entity);

        telemetry.task("cluster.create", "success", 100, entity.getName(), "cluster");
        telemetry.event("cluster", "info", "openvcp-manager", "Cluster created: " + entity.getName(), entity.getName());
        telemetry.audit("openvcp", "create-cluster", entity.getName(), "success");
        telemetry.log("INFO", "openvcp-manager", "Create cluster " + entity.getName());
        return Map.of("message", "Cluster created");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) throws Exception {
        return repository.findById(id).map(entity -> {
            if (body.get("name") != null) entity.setName((String) body.get("name"));
            if (body.get("description") != null) entity.setDescription((String) body.get("description"));
            if (body.get("zone") != null) entity.setZone((String) body.get("zone"));
            if (body.get("hosts") != null) entity.setHosts(hostsToJson(body));
            if (body.get("status") != null) entity.setStatus(body.get("status").toString());
            repository.save(entity);
            telemetry.event("cluster", "info", "openvcp-manager", "Cluster updated: " + entity.getName(), entity.getName());
            telemetry.audit("openvcp", "update-cluster", entity.getName(), "success");
            telemetry.log("INFO", "openvcp-manager", "Update cluster " + entity.getName());
            return Map.<String, Object>of("message", "Cluster updated");
        }).orElse(Map.<String, Object>of("message", "Cluster not found"));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.findById(id).ifPresent(entity -> {
            repository.delete(entity);
            telemetry.event("cluster", "warning", "openvcp-manager", "Cluster deleted: " + entity.getName(), entity.getName());
            telemetry.audit("openvcp", "delete-cluster", entity.getName(), "success");
            telemetry.log("WARN", "openvcp-manager", "Delete cluster " + entity.getName());
        });
        return Map.of("message", "Cluster deleted");
    }

    private Map<String, Object> toDto(ClusterEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("zone", e.getZone());
        m.put("hosts", parseHosts(e.getHosts()));
        m.put("status", e.getStatus());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }

    private List<String> parseHosts(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        try {
            return mapper.readValue(raw, mapper.getTypeFactory().constructCollectionType(List.class, String.class));
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String hostsToJson(Map<String, Object> body) {
        Object hosts = body.get("hosts");
        if (hosts == null) return null;
        try {
            return mapper.writeValueAsString(hosts);
        } catch (Exception ex) {
            return null;
        }
    }
}