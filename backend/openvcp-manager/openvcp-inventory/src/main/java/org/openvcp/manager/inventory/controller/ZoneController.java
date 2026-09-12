package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.ClusterEntity;
import org.openvcp.manager.database.entity.ZoneEntity;
import org.openvcp.manager.database.repository.ClusterRepository;
import org.openvcp.manager.database.repository.ZoneRepository;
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
 * Availability zones: logical groupings of hosts, persisted in PostgreSQL.
 * Each zone belongs to a Datacenter and contains Clusters (Zone -> Cluster -> Host).
 */
@RestController
@RequestMapping("/api/v1/zones")
public class ZoneController {

    private final ZoneRepository repository;
    private final ClusterRepository clusterRepository;
    private final TelemetryService telemetry;
    private final ObjectMapper mapper = new ObjectMapper();

    public ZoneController(ZoneRepository repository, ClusterRepository clusterRepository, TelemetryService telemetry) {
        this.repository = repository;
        this.clusterRepository = clusterRepository;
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
        ZoneEntity entity = new ZoneEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setDatacenter((String) body.get("datacenter"));
        repository.save(entity);

        telemetry.task("zone.create", "success", 100, entity.getName(), "zone");
        telemetry.event("zone", "info", "openvcp-manager", "Zone created: " + entity.getName(), entity.getName());
        telemetry.audit("openvcp", "create-zone", entity.getName(), "success");
        telemetry.log("INFO", "openvcp-manager", "Create zone " + entity.getName());
        return Map.of("message", "Zone created");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) throws Exception {
        return repository.findById(id).map(entity -> {
            if (body.get("name") != null) entity.setName((String) body.get("name"));
            if (body.get("description") != null) entity.setDescription((String) body.get("description"));
            if (body.get("datacenter") != null) entity.setDatacenter((String) body.get("datacenter"));
            repository.save(entity);
            telemetry.event("zone", "info", "openvcp-manager", "Zone updated: " + entity.getName(), entity.getName());
            telemetry.audit("openvcp", "update-zone", entity.getName(), "success");
            telemetry.log("INFO", "openvcp-manager", "Update zone " + entity.getName());
            return Map.<String, Object>of("message", "Zone updated");
        }).orElse(Map.<String, Object>of("message", "Zone not found"));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        var zone = repository.findById(id);
        if (zone.isEmpty()) {
            return Map.of("message", "Zone deleted");
        }
        ZoneEntity entity = zone.get();
        List<String> memberClusters = clusterRepository.findAll().stream()
                .filter(c -> entity.getName().equals(c.getZone()))
                .map(ClusterEntity::getName)
                .toList();
        if (!memberClusters.isEmpty()) {
            return Map.of("message", "Zone \"" + entity.getName() + "\" still contains clusters: " + memberClusters);
        }
        repository.delete(entity);
        telemetry.event("zone", "warning", "openvcp-manager", "Zone deleted: " + entity.getName(), entity.getName());
        telemetry.audit("openvcp", "delete-zone", entity.getName(), "success");
        telemetry.log("WARN", "openvcp-manager", "Delete zone " + entity.getName());
        return Map.of("message", "Zone deleted");
    }

    private Map<String, Object> toDto(ZoneEntity e) {
        List<String> clusters = clusterRepository.findAll().stream()
                .filter(c -> e.getName().equals(c.getZone()))
                .map(ClusterEntity::getName)
                .toList();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("datacenter", e.getDatacenter());
        m.put("clusters", clusters);
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }
}