package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.DatacenterEntity;
import org.openvcp.manager.database.repository.DatacenterRepository;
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

@RestController
@RequestMapping("/api/v1/datacenters")
public class DatacenterController {

    private final DatacenterRepository repository;
    private final TelemetryService telemetry;
    private final ObjectMapper mapper = new ObjectMapper();

    public DatacenterController(DatacenterRepository repository, TelemetryService telemetry) {
        this.repository = repository;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(DatacenterController::toDto).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) {
        if (body.get("name") == null || body.get("name").toString().isBlank()) {
            throw new IllegalArgumentException("Datacenter name is required");
        }

        DatacenterEntity entity = new DatacenterEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setLocation((String) body.get("location"));
        entity.setContactEmail((String) body.get("contactEmail"));
        entity.setStatus((String) body.getOrDefault("status", "active"));

        repository.save(entity);

        String name = entity.getName();
        telemetry.task("datacenter.create", "success", 100, name, "datacenter");
        telemetry.event("datacenter", "info", "openvcp-manager", "Datacenter created: " + name, name);
        telemetry.audit("openvcp", "create-datacenter", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Create Datacenter " + name);

        return Map.of("message", "Datacenter created");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        repository.findById(id).ifPresent(entity -> {
            if (body.get("name") != null) entity.setName((String) body.get("name"));
            if (body.get("description") != null) entity.setDescription((String) body.get("description"));
            if (body.get("location") != null) entity.setLocation((String) body.get("location"));
            if (body.get("contactEmail") != null) entity.setContactEmail((String) body.get("contactEmail"));
            if (body.get("status") != null) entity.setStatus((String) body.get("status"));
            repository.save(entity);
            telemetry.event("datacenter", "info", "openvcp-manager", "Datacenter updated: " + entity.getName(), entity.getName());
            telemetry.audit("openvcp", "update-datacenter", entity.getName(), "success");
            telemetry.log("INFO", "openvcp-manager", "Update Datacenter " + entity.getName());
        });
        return Map.of("message", "Datacenter updated");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.findById(id).ifPresent(e -> {
            repository.delete(e);
            telemetry.event("datacenter", "warning", "openvcp-manager", "Datacenter deleted: " + e.getName(), e.getName());
            telemetry.audit("openvcp", "delete-datacenter", e.getName(), "success");
            telemetry.log("WARN", "openvcp-manager", "Delete Datacenter " + e.getName());
        });
        return Map.of("message", "Datacenter deleted");
    }

    private static Map<String, Object> toDto(DatacenterEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("location", e.getLocation());
        m.put("contactEmail", e.getContactEmail());
        m.put("status", e.getStatus());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }
}