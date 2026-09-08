package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.ApiKeyEntity;
import org.openvcp.manager.database.repository.ApiKeyRepository;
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
 * API keys for automation and integration.
 */
@RestController
@RequestMapping("/api/v1/api-keys")
public class ApiKeyController {

    private final ApiKeyRepository repository;

    public ApiKeyController(ApiKeyRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId().toString());
            m.put("name", e.getName());
            m.put("created", e.getCreated() != null ? e.getCreated().toString() : "");
            m.put("lastUsed", e.getLastUsed() != null ? e.getLastUsed().toString() : "");
            m.put("status", e.getStatus());
            return m;
        }).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        ApiKeyEntity entity = new ApiKeyEntity();
        entity.setName(body.get("name"));
        entity.setStatus("active");
        repository.save(entity);
        return Map.of("message", "API key created");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
        return Map.of("message", "API key revoked");
    }
}
