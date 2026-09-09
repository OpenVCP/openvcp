package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Aggregated platform statistics for the Overview screen (source: Incus).
 */
@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final IncusClient incus;

    public DashboardController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() throws Exception {
        JsonNode urls = incus.metadata("/1.0/instances");
        int totalVms = 0;
        int runningVms = 0;
        int totalContainers = 0;
        int runningContainers = 0;

        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode inst = incus.metadata("/1.0/instances/" + name);
            String type = inst.path("type").asText("container");
            boolean running = "Running".equalsIgnoreCase(inst.path("status").asText(""));

            if ("virtual-machine".equals(type)) {
                totalVms++;
                if (running) {
                    runningVms++;
                }
            } else {
                totalContainers++;
                if (running) {
                    runningContainers++;
                }
            }
        }

        // Host resources from Incus
        JsonNode resources = incus.metadata("/1.0/resources");
        long totalMemory = 0L;
        long usedMemory = 0L;
        double load1 = 0.0;
        if (resources != null) {
            totalMemory = resources.path("memory").asLong(0L);
            usedMemory = resources.path("memory").path("used").asLong(0L);
            load1 = resources.path("load").path("average").path("1min").asDouble(0.0);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("hosts", Map.of("total", 1, "healthy", 1, "memory_total_bytes", totalMemory, "memory_used_bytes", usedMemory, "load_1min", load1));
        result.put("vms", Map.of("total", totalVms, "running", runningVms));
        result.put("containers", Map.of("total", totalContainers, "running", runningContainers));
        result.put("tasks", Map.of("total", 0, "running", 0, "failed", 0));
        result.put("alerts", Map.of("critical", 0, "warning", 0));
        return result;
    }
}
