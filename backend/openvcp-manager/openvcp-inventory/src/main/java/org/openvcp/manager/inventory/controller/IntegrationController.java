package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.IntegrationEntity;
import org.openvcp.manager.database.repository.IntegrationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Integrations with external systems - specifically Proxmox Backup Server (PBS).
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
        List<Map<String, Object>> result = repository.findAll().stream().map(this::toDto).toList();
        return Map.of("data", result);
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable("id") UUID id) {
        return repository.findById(id).map(this::toDto)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        IntegrationEntity entity = new IntegrationEntity();
        entity.setName(body.get("name"));
        entity.setType("pbs"); // PBS only
        entity.setEndpoint(body.get("endpoint")); // PBS API endpoint
        entity.setStatus("connected");
        entity.setPbsServer(body.get("pbsServer"));
        entity.setPbsUser(body.get("pbsUser"));
        entity.setPbsDatastore(body.get("pbsDatastore"));
        entity.setPbsFingerprint(body.get("pbsFingerprint"));
        repository.save(entity);
        return Map.of("message", "PBS integration added", "id", entity.getId().toString());
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, String> body) {
        IntegrationEntity entity = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
        if (body.get("name") != null) entity.setName(body.get("name"));
        if (body.get("endpoint") != null) entity.setEndpoint(body.get("endpoint"));
        if (body.get("pbsServer") != null) entity.setPbsServer(body.get("pbsServer"));
        if (body.get("pbsUser") != null) entity.setPbsUser(body.get("pbsUser"));
        if (body.get("pbsDatastore") != null) entity.setPbsDatastore(body.get("pbsDatastore"));
        if (body.get("pbsFingerprint") != null) entity.setPbsFingerprint(body.get("pbsFingerprint"));
        if (body.get("status") != null) entity.setStatus(body.get("status"));
        repository.save(entity);
        return Map.of("message", "PBS integration updated");
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
    }

    private Map<String, Object> toDto(IntegrationEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("type", e.getType());
        m.put("endpoint", e.getEndpoint());
        m.put("status", e.getStatus());
        m.put("pbsServer", e.getPbsServer());
        m.put("pbsUser", e.getPbsUser());
        m.put("pbsDatastore", e.getPbsDatastore());
        m.put("pbsFingerprint", e.getPbsFingerprint());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }
}
