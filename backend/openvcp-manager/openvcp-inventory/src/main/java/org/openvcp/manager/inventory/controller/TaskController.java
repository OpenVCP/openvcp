package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.TaskEntity;
import org.openvcp.manager.database.repository.TaskRepository;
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
}
