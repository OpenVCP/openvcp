package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.TenantEntity;
import org.openvcp.manager.database.entity.VdcEntity;
import org.openvcp.manager.database.repository.TenantRepository;
import org.openvcp.manager.database.repository.VdcRepository;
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

@RestController
@RequestMapping("/api/v1/tenants")
public class TenantController {

    private final TenantRepository tenantRepository;
    private final VdcRepository vdcRepository;

    public TenantController(TenantRepository tenantRepository, VdcRepository vdcRepository) {
        this.tenantRepository = tenantRepository;
        this.vdcRepository = vdcRepository;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = tenantRepository.findAll().stream().map(this::toDto).toList();
        return Map.of("data", result);
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable("id") UUID id) {
        return tenantRepository.findById(id).map(this::toDto)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tenant not found"));
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) {
        TenantEntity entity = new TenantEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setExternalId((String) body.get("externalId"));
        if (body.get("vdcId") != null) {
            UUID vdcId = UUID.fromString((String) body.get("vdcId"));
            vdcRepository.findById(vdcId).ifPresent(entity::setVdc);
        }
        entity.setStatus("active");
        tenantRepository.save(entity);
        return Map.of("message", "Tenant created", "id", entity.getId().toString());
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        TenantEntity entity = tenantRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tenant not found"));
        if (body.get("name") != null) entity.setName((String) body.get("name"));
        if (body.get("description") != null) entity.setDescription((String) body.get("description"));
        if (body.get("externalId") != null) entity.setExternalId((String) body.get("externalId"));
        if (body.get("status") != null) entity.setStatus((String) body.get("status"));
        if (body.get("vdcId") != null) {
            UUID vdcId = UUID.fromString((String) body.get("vdcId"));
            vdcRepository.findById(vdcId).ifPresent(entity::setVdc);
        }
        tenantRepository.save(entity);
        return Map.of("message", "Tenant updated");
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") UUID id) {
        tenantRepository.deleteById(id);
    }

    private Map<String, Object> toDto(TenantEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("description", e.getDescription());
        m.put("externalId", e.getExternalId());
        m.put("status", e.getStatus());
        m.put("vdcId", e.getVdc() != null ? e.getVdc().getId().toString() : null);
        m.put("vdcName", e.getVdc() != null ? e.getVdc().getName() : null);
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
        return m;
    }
}