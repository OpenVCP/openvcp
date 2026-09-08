package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.LogEntity;
import org.openvcp.manager.database.repository.LogRepository;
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
 * Aggregated platform logs.
 */
@RestController
@RequestMapping("/api/v1/logs")
public class LogController {

    private final LogRepository repository;

    public LogController(LogRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "limit", defaultValue = "100") int limit) {
        List<Map<String, Object>> result = repository
            .findAll(PageRequest.of(0, limit, Sort.by(Sort.Direction.DESC, "timestamp")))
            .stream().map(e -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", e.getId().toString());
                m.put("timestamp", e.getTimestamp() != null ? e.getTimestamp().toString() : "");
                m.put("level", e.getLevel());
                m.put("source", e.getSource());
                m.put("message", e.getMessage());
                return m;
            }).toList();
        return Map.of("data", result);
    }
}
