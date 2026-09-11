package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.TaskEntity;
import org.openvcp.manager.database.repository.TaskRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Asynchronous tasks (created by the reconciler/scheduler).
 */
@RestController
@RequestMapping("/api/v1/tasks")
public class TaskController {

    private final TaskRepository repository;

    public TaskController(TaskRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "limit", defaultValue = "50") int limit) {
        List<Map<String, Object>> result = repository
            .findAll(PageRequest.of(0, limit, Sort.by(Sort.Direction.DESC, "createdAt")))
            .stream().map(e -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", e.getId().toString());
                m.put("type", e.getType());
                m.put("status", e.getStatus());
                m.put("progress", e.getProgress());
                m.put("targetName", e.getTargetName());
                m.put("targetType", e.getTargetType());
                m.put("error", e.getError());
                m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : "");
                return m;
            }).toList();
        return Map.of("data", result);
    }

    @GetMapping("/statistics")
    public Map<String, Object> statistics() {
        List<Object[]> byStatus = repository.countByStatus();
        List<Object[]> byType = repository.countByType();
        List<Object[]> byDay = repository.countByDay();
        OffsetDateTime since = OffsetDateTime.now().minusDays(7);
        List<Object[]> recentStatus = repository.countByStatusSince(since);

        Map<String, Object> distributions = new LinkedHashMap<>();
        for (Object[] row : byStatus) {
            distributions.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }
        List<Map<String, Object>> byStatusSeries = new ArrayList<>();
        for (Map.Entry<String, Object> e : distributions.entrySet()) {
            byStatusSeries.add(Map.of("status", e.getKey(), "count", e.getValue()));
        }

        List<Map<String, Object>> byTypeSeries = new ArrayList<>();
        for (Object[] row : byType) {
            byTypeSeries.add(Map.of("type", String.valueOf(row[0]), "count", ((Number) row[1]).longValue()));
        }

        List<Map<String, Object>> byDaySeries = new ArrayList<>();
        for (Object[] row : byDay) {
            byDaySeries.add(Map.of("date", String.valueOf(row[0]), "count", ((Number) row[1]).longValue()));
        }

        List<Map<String, Object>> recentStatusSeries = new ArrayList<>();
        for (Object[] row : recentStatus) {
            recentStatusSeries.add(Map.of("status", String.valueOf(row[0]), "count", ((Number) row[1]).longValue()));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", repository.count());
        result.put("running", distributions.getOrDefault("running", 0L));
        result.put("success", distributions.getOrDefault("success", 0L));
        result.put("failed", distributions.getOrDefault("failed", 0L));
        result.put("pending", distributions.getOrDefault("pending", 0L));
        result.put("cancelled", distributions.getOrDefault("cancelled", 0L));
        result.put("last7days", repository.countByCreatedAtAfter(OffsetDateTime.now().minusDays(7)));
        result.put("successRate", distributions.getOrDefault("success", 0L));
        result.put("byStatus", byStatusSeries);
        result.put("byType", byTypeSeries);
        result.put("byDay", byDaySeries);
        result.put("byStatusLast7Days", recentStatusSeries);
        return Map.of("data", result);
    }
}
