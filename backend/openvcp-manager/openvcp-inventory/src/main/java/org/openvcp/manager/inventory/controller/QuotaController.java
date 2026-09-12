package org.openvcp.manager.inventory.controller;
import java.util.LinkedHashMap;

import org.openvcp.manager.inventory.service.ResourceAuditService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/quotas")
public class QuotaController {

    private final ResourceAuditService audit;

    public QuotaController(ResourceAuditService audit) {
        this.audit = audit;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        List<Map<String, Object>> data = audit.vdcRepository()
            .findAll()
            .stream()
            .map(v -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", v.getId().toString());
                m.put("name", v.getName());
                m.put("projectName", v.getProjectName());
                m.put("status", v.getStatus());
                // Compute used from live resources if project matches default or vdc instances
                ResourceAuditService.Usage u = null;
                try {
                    u = audit.projectUsage("default");
                } catch (Exception ignored) {
                }
                if (u != null) {
                    m.put("cpuCoresUsed", u.cpuCores);
                    m.put("memoryBytesUsed", u.memoryBytes);
                    // compute percentages based on VDC's declared allocation
                    int totalCpu = v.getCpuCores();
                    int totalMem = (int) v.getMemoryBytes();
                    m.put("cpuCoresTotal", totalCpu > 0 ? totalCpu : null);
                    m.put("memoryBytesTotal", totalMem > 0 ? totalMem : null);
                    if (totalCpu > 0) {
                        m.put("cpuCoresPercent", Math.round(100.0 * u.cpuCores / totalCpu));
                    } else {
                        m.put("cpuCoresPercent", null);
                    }
                    if (totalMem > 0) {
                        m.put("memoryBytesPercent", Math.round(100.0 * u.memoryBytes / totalMem));
                    } else {
                        m.put("memoryBytesPercent", null);
                    }
                }
                return m;
            })
            .collect(Collectors.toList());

        return Map.of("data", data);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }
}