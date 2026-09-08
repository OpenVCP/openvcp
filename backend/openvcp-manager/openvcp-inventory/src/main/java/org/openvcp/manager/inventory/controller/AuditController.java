package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.AuditLogEntity;
import org.openvcp.manager.database.repository.AuditLogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Audit trail of administrative actions.
 */
@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    private final AuditLogRepository repository;

    public AuditController(AuditLogRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "limit", defaultValue = "100") int limit) {
        List<Map<String, Object>> result = repository
            .findAll(PageRequest.of(0, limit, Sort.by(Sort.Direction.DESC, "createdAt")))
            .stream().map(e -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", e.getId().toString());
                m.put("actor", e.getActor());
                m.put("action", e.getAction());
                m.put("resource", e.getResource());
                m.put("outcome", e.getOutcome());
                m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
                return m;
            }).toList();
        return Map.of("data", result);
    }
}
