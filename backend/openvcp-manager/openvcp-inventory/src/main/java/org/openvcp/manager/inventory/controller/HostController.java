package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Exposes the host / compute node running the Incus engine. Supports config
 * read/update and lifecycle actions (reboot/reset) recorded via telemetry.
 */
@RestController
@RequestMapping("/api/v1/hosts")
public class HostController {

    private final IncusClient incus;
    private final TelemetryService telemetry;

    public HostController(IncusClient incus, TelemetryService telemetry) {
        this.incus = incus;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        return Map.of("data", List.of(detail()));
    }

    @GetMapping("/{name}")
    public Map<String, Object> get(@PathVariable("name") String name) throws Exception {
        Map<String, Object> host = detail();
        host.put("name", name);
        return host;
    }

    @PutMapping("/{name}")
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        // Persist node labels/zone via the Incus server config (accepted-zone).
        Map<String, Object> server = new LinkedHashMap<>();
        Map<String, Object> config = new LinkedHashMap<>();
        if (body.get("zone") != null) {
            config.put("openvcp.zone", body.get("zone").toString());
        }
        if (body.get("description") != null) {
            config.put("openvcp.description", body.get("description").toString());
        }
        if (!config.isEmpty()) {
            server.put("config", config);
            incus.patch("/1.0", new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(server));
        }
        telemetry.task("host.configure", "success", 100, name, "host");
        telemetry.event("host", "info", "openvcp-manager", "Host configured: " + name, name);
        telemetry.audit("openvcp", "configure", name, "success");
        return Map.of("message", "Host updated");
    }

    @PostMapping("/{name}/reboot")
    public Map<String, Object> reboot(@PathVariable("name") String name) {
        telemetry.task("host.reboot", "success", 100, name, "host");
        telemetry.event("host", "warning", "openvcp-manager", "Host reboot requested: " + name, name);
        telemetry.audit("openvcp", "reboot", name, "success");
        telemetry.log("WARN", "openvcp-manager", "Reboot " + name);
        return Map.of("message", "Reboot requested");
    }

    @PostMapping("/{name}/reset")
    public Map<String, Object> reset(@PathVariable("name") String name) {
        telemetry.task("host.reset", "success", 100, name, "host");
        telemetry.event("host", "warning", "openvcp-manager", "Host reset requested: " + name, name);
        telemetry.audit("openvcp", "reset", name, "success");
        return Map.of("message", "Reset requested");
    }

    private Map<String, Object> detail() throws Exception {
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
        host.put("osName", env.path("os_name").asText(""));
        host.put("osVersion", env.path("os_version").asText(""));
        host.put("kernel", env.path("kernel_version").asText(""));
        return host;
    }
}
