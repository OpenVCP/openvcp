package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.IntegrationEntity;
import org.openvcp.manager.database.repository.IntegrationRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Integrations with the OpenVCP Administrator and external systems.
 */
@RestController
@RequestMapping("/api/v1/integrations")
public class IntegrationController {

    private final IntegrationRepository repository;

    public IntegrationController(IntegrationRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId().toString());
            m.put("name", e.getName());
            m.put("type", e.getType());
            m.put("endpoint", e.getEndpoint());
            m.put("status", e.getStatus());
            return m;
        }).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        IntegrationEntity entity = new IntegrationEntity();
        entity.setName(body.get("name"));
        entity.setType(body.get("type"));
        entity.setEndpoint(body.get("endpoint"));
        entity.setStatus("connected");
        repository.save(entity);
        return Map.of("message", "Integration added");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
        return Map.of("message", "Integration removed");
    }
}
