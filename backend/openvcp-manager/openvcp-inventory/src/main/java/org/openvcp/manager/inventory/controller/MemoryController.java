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
@RequestMapping("/api/v1/memory")
public class MemoryController {

    private final ResourceAuditService audit;

    public MemoryController(ResourceAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public Map<String, Object> overview() throws Exception {
        ResourceAuditService.Usage total = audit.totalUsage();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalBytes", total.memoryBytes);
        result.put("usedBytes", total.memoryBytes); // total memory from instances; actual used by hypervisor in /resources

        // aggregated per-host breakdown
        List<Map<String, Object>> hosts = audit.computePools().stream()
            .map(p -> {
                Map<String, Object> h = new HashMap<>();
                h.put("name", p.get("name"));
                h.put("zone", p.get("zone"));
                // memoryBytes stored as long in entity
                long mem = ((Number) p.get("memoryBytes")).longValue();
                h.put("memoryTotal", mem);
                h.put("memoryUsed", mem);
                return h;
            })
            .collect(Collectors.toList());

        Map<String, Object> result2 = new LinkedHashMap<>();
        result2.put("totalBytes", total.memoryBytes);
        result2.put("hosts", hosts);
        return result2;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}