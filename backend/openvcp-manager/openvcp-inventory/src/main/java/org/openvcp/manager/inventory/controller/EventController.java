package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.EventEntity;
import org.openvcp.manager.database.repository.EventRepository;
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
 * Platform events and notifications.
 */
@RestController
@RequestMapping("/api/v1/events")
public class EventController {

    private final EventRepository repository;

    public EventController(EventRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "limit", defaultValue = "100") int limit) {
        List<Map<String, Object>> result = repository
            .findAll(PageRequest.of(0, limit, Sort.by(Sort.Direction.DESC, "createdAt")))
            .stream().map(e -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", e.getId().toString());
                m.put("type", e.getType());
                m.put("severity", e.getSeverity());
                m.put("source", e.getSource());
                m.put("message", e.getMessage());
                m.put("targetName", e.getTargetName());
                m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
                return m;
            }).toList();
        return Map.of("data", result);
    }
}
