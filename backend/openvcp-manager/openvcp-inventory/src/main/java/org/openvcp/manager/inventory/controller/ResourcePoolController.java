package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.inventory.service.ResourceAuditService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Resource Pools: compute pools (aggregated per cluster/host) and storage
 * pools, with live allocation vs capacity. Pure aggregation of the real
 * hypervisor and registered hosts.
 */
@RestController
@RequestMapping("/api/v1/resource-pools")
public class ResourcePoolController {

    private final ResourceAuditService audit;

    public ResourcePoolController(ResourceAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        ResourceAuditService.Usage usage = audit.totalUsage();
        var server = audit.serverResources();

        List<Map<String, Object>> compute = new ArrayList<>();
        for (Map<String, Object> pool : audit.computePools()) {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("name", pool.get("name"));
            p.put("type", "compute");
            p.put("zone", pool.get("zone"));
            p.put("hosts", pool.get("hosts"));
            p.put("cpuCores", pool.get("cpuCores"));
            p.put("memoryBytes", pool.get("memoryBytes"));
            p.put("cpuAllocated", usage.cpuCores);
            p.put("memoryAllocated", usage.memoryBytes);
            compute.add(p);
        }

        List<Map<String, Object>> storage = audit.storagePools();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("compute", compute);
        result.put("storage", storage);
        result.put("totals", Map.of(
            "cpuCores", server.get("cpuTotal"),
            "cpuUsed", server.get("cpuUsed"),
            "memoryTotal", server.get("memoryTotal"),
            "memoryUsed", server.get("memoryUsed"),
            "cpuAllocated", usage.cpuCores,
            "memoryAllocated", usage.memoryBytes));
        return Map.of("data", result);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}