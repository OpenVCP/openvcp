package org.openvcp.manager.inventory.controller;
import java.util.LinkedHashMap;

import org.openvcp.manager.inventory.service.ResourceAuditService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/compute")
public class ComputeController {

    private final ResourceAuditService audit;

    public ComputeController(ResourceAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public Map<String, Object> overview() throws Exception {
        ResourceAuditService.Usage total = audit.totalUsage();
        Map<String, Object> server = audit.serverResources();

        List<Map<String, Object>> byHost;
        try {
            byHost = audit.computePools().stream()
                .map(p -> {
                    Map<String, Object> h = new HashMap<>();
                    h.put("name", p.get("name"));
                    h.put("zone", p.get("zone"));
                    h.put("hosts", p.get("hosts"));
                    h.put("cpuCores", p.get("cpuCores"));
                    h.put("cpuUsed", ((Number) p.get("cpuCores")).intValue());
                    h.put("memoryBytes", p.get("memoryBytes"));
                    h.put("memoryUsed", ((Number) p.get("memoryBytes")).intValue());
                    h.put("cpuAllocated", total.cpuCores);
                    h.put("memoryAllocated", total.memoryBytes);
                    return h;
                })
                .collect(Collectors.toList());
        } catch (Exception e) {
            byHost = List.of();
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalCores", total.cpuCores);
        result.put("totalMemoryBytes", total.memoryBytes);
        result.put("allocatedCores", total.cpuCores);
        result.put("allocatedMemoryBytes", total.memoryBytes);
        result.put("serverCpuTotal", server.get("cpuTotal"));
        result.put("serverCpuUsed", server.get("cpuUsed"));
        result.put("serverMemoryTotal", server.get("memoryTotal"));
        result.put("serverMemoryUsed", server.get("memoryUsed"));
        result.put("byHost", byHost);
        return Map.of("data", result);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}