package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Exposes the host / compute node running the Incus engine.
 */
@RestController
@RequestMapping("/api/v1/hosts")
public class HostController {

    private final IncusClient incus;

    public HostController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode env = incus.metadata("/1.0").path("environment");
        JsonNode resources = incus.metadata("/1.0/resources");
        JsonNode cpu = resources.path("cpu");
        JsonNode memory = resources.path("memory");

        String name = env.path("server_name").asText("openvcp");

        Map<String, Object> host = new LinkedHashMap<>();
        host.put("id", name);
        host.put("name", name);
        host.put("status", "online");
        host.put("cpuCores", cpu.path("total").asInt(0));
        host.put("cpuThreads", cpu.path("total").asInt(0));
        host.put("memoryBytes", memory.path("total").asLong(0));
        host.put("zone", "default");
        host.put("agentVersion", env.path("driver_version").asText(""));
        host.put("engineVersion", env.path("server_version").asText(""));
        host.put("engineStatus", "up");

        return Map.of("data", List.of(host));
    }
}
