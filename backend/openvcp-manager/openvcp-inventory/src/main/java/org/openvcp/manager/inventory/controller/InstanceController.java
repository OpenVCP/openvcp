package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lists and manages the host's LXC/VM instances (source of truth: Incus).
 * Supports filtering by type, lifecycle operations, create (with full config),
 * and reading/updating an instance's configuration.
 */
@RestController
@RequestMapping("/api/v1/instances")
public class InstanceController {

    private final IncusClient incus;
    private final ObjectMapper mapper = new ObjectMapper();
    private final TelemetryService telemetry;

    public InstanceController(IncusClient incus, TelemetryService telemetry) {
        this.incus = incus;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "type", required = false) String type) throws Exception {
        String host = incus.serverName();
        JsonNode urls = incus.metadata("/1.0/instances");
        List<Map<String, Object>> result = new ArrayList<>();

        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode inst = incus.metadata("/1.0/instances/" + name);
            String rawType = inst.path("type").asText("container");
            String normType = "virtual-machine".equals(rawType) ? "virtual-machine" : "container";

            if (type != null && !type.isBlank() && !type.equals(normType)) {
                continue;
            }

            JsonNode state = incus.metadata("/1.0/instances/" + name + "/state");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", name);
            item.put("name", name);
            item.put("status", inst.path("status").asText("").toLowerCase());
            item.put("type", normType);
            item.put("cpu", inst.path("config").path("limits.cpu").asInt(1));
            item.put("memory", state.path("memory").path("total").asLong(0));
            item.put("host", host);
            item.put("ip", extractIp(inst, state));
            item.put("createdAt", inst.path("created_at").asText(""));
            result.add(item);
        }

        return Map.of("data", result);
    }

    @GetMapping("/{name}")
    public Map<String, Object> get(@PathVariable("name") String name) throws Exception {
        JsonNode inst = incus.metadata("/1.0/instances/" + name);
        JsonNode state = incus.metadata("/1.0/instances/" + name + "/state");

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", name);
        item.put("name", name);
        item.put("type", inst.path("type").asText("container"));
        item.put("status", inst.path("status").asText("").toLowerCase());
        item.put("cpu", inst.path("config").path("limits.cpu").asText(""));
        item.put("memory", inst.path("config").path("limits.memory").asText(""));
        item.put("description", inst.path("description").asText(""));
        item.put("profiles", inst.path("profiles"));
        item.put("config", inst.path("config"));
        item.put("devices", inst.path("devices"));
        item.put("ip", extractIp(inst, state));
        return item;
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        String name = (String) body.get("name");
        String image = (String) body.getOrDefault("image", "images:rockylinux/10");
        String type = (String) body.getOrDefault("type", "container");

        boolean isFingerprint = image.matches("[0-9a-f]{64}");
        Map<String, Object> source = new LinkedHashMap<>();
        source.put("type", "image");
        source.put(isFingerprint ? "fingerprint" : "alias", image);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("type", type);
        payload.put("source", source);

        Map<String, Object> config = new LinkedHashMap<>();
        if (body.get("cpu") != null && !body.get("cpu").toString().isBlank()) {
            config.put("limits.cpu", body.get("cpu").toString());
        }
        if (body.get("memory") != null && !body.get("memory").toString().isBlank()) {
            config.put("limits.memory", body.get("memory").toString());
        }
        if (!config.isEmpty()) {
            payload.put("config", config);
        }

        Map<String, Object> devices = buildDevices(body);
        if (!devices.isEmpty()) {
            payload.put("devices", devices);
        }

        incus.post("/1.0/instances", mapper.writeValueAsString(payload));
        telemetry.task("instance.create", "running", 0, name, type);
        telemetry.event("instance", "info", "openvcp-manager", "Instance creation started: " + name, name);
        telemetry.audit("openvcp", "create", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Create " + type + " " + name);
        return Map.of("message", "Instance creation started");
    }

    @PutMapping("/{name}")
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        Map<String, Object> payload = new LinkedHashMap<>();

        Map<String, Object> config = new LinkedHashMap<>();
        if (body.get("cpu") != null && !body.get("cpu").toString().isBlank()) {
            config.put("limits.cpu", body.get("cpu").toString());
        }
        if (body.get("memory") != null && !body.get("memory").toString().isBlank()) {
            config.put("limits.memory", body.get("memory").toString());
        }
        if (!config.isEmpty()) {
            payload.put("config", config);
        }

        if (body.get("description") != null) {
            payload.put("description", body.get("description").toString());
        }

        Map<String, Object> devices = buildDevices(body);
        if (!devices.isEmpty()) {
            payload.put("devices", devices);
        }

        incus.put("/1.0/instances/" + name, mapper.writeValueAsString(payload));
        return Map.of("message", "Instance updated");
    }

    private Map<String, Object> buildDevices(Map<String, Object> body) {
        Map<String, Object> devices = new LinkedHashMap<>();

        if (body.get("disk") != null && !body.get("disk").toString().isBlank()) {
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("type", "disk");
            root.put("path", "/");
            root.put("pool", "default");
            root.put("size", body.get("disk").toString() + "GiB");
            devices.put("root", root);
        }

        if (body.get("network") != null && !body.get("network").toString().isBlank()) {
            Map<String, Object> eth0 = new LinkedHashMap<>();
            eth0.put("type", "nic");
            eth0.put("network", body.get("network").toString());
            if (body.get("ip") != null && !body.get("ip").toString().isBlank()) {
                eth0.put("ipv4.address", body.get("ip").toString());
            }
            devices.put("eth0", eth0);
        }

        return devices;
    }

    @PostMapping("/{name}/start")
    public Map<String, Object> start(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"start\"}");
        telemetry.task("instance.start", "success", 100, name, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance started: " + name, name);
        telemetry.audit("openvcp", "start", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Start " + name);
        return Map.of("message", "Instance started");
    }

    @PostMapping("/{name}/stop")
    public Map<String, Object> stop(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"stop\"}");
        telemetry.task("instance.stop", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance stopped: " + name, name);
        telemetry.audit("openvcp", "stop", name, "success");
        return Map.of("message", "Instance stopped");
    }

    @PostMapping("/{name}/restart")
    public Map<String, Object> restart(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\"}");
        telemetry.task("instance.restart", "success", 100, name, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance restarted: " + name, name);
        telemetry.audit("openvcp", "restart", name, "success");
        return Map.of("message", "Instance restarted");
    }

    @PostMapping("/{name}/reset")
    public Map<String, Object> reset(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\",\"force\":true}");
        telemetry.task("instance.reset", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance reset: " + name, name);
        telemetry.audit("openvcp", "reset", name, "success");
        return Map.of("message", "Instance reset");
    }

    @PostMapping("/{name}/delete")
    public Map<String, Object> delete(@PathVariable("name") String name) throws Exception {
        try {
            incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"stop\",\"force\":true}");
        } catch (Exception ignored) {
            // instance already stopped
        }
        waitUntilStopped(name);
        incus.delete("/1.0/instances/" + name + "?force=1");
        telemetry.task("instance.delete", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance deleted: " + name, name);
        telemetry.audit("openvcp", "delete", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Delete " + name);
        return Map.of("message", "Instance deleted");
    }

    @PostMapping("/{name}/clone")
    public Map<String, Object> clone(@PathVariable("name") String name,
                                     @RequestBody Map<String, String> body) throws Exception {
        String newName = body.get("new_name");
        String snapshot = body.get("snapshot");
        String source = snapshot != null && !snapshot.isBlank()
            ? String.format("{\"type\":\"snapshot\",\"source\":\"%s/%s\"}", name, snapshot)
            : String.format("{\"type\":\"copy\",\"source\":\"%s\"}", name);
        String payload = String.format("{\"name\":\"%s\",\"source\":%s}", newName, source);
        incus.post("/1.0/instances", payload);
        telemetry.task("instance.clone", "running", 0, newName, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Clone started: " + name + " -> " + newName, newName);
        telemetry.audit("openvcp", "clone", newName, "success");
        return Map.of("message", "Clone started");
    }

    @PostMapping("/{name}/rename")
    public Map<String, Object> rename(@PathVariable("name") String name,
                                      @RequestBody Map<String, String> body) throws Exception {
        String newName = body.get("new_name");
        incus.post("/1.0/instances/" + name, "{\"name\":\"" + newName + "\"}");
        telemetry.task("instance.rename", "success", 100, newName, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance renamed: " + name + " -> " + newName, newName);
        telemetry.audit("openvcp", "rename", newName, "success");
        return Map.of("message", "Instance renamed");
    }

    @GetMapping("/{name}/state")
    public Map<String, Object> state(@PathVariable("name") String name) throws Exception {
        JsonNode state = incus.metadata("/1.0/instances/" + name + "/state");
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("status", state.path("status").asText(""));
        item.put("pid", state.path("pid").asLong(0));
        item.put("processes", state.path("processes").asLong(0));
        item.put("startedAt", state.path("started_at").asText(""));
        item.put("cpu", state.path("cpu"));
        item.put("memory", state.path("memory"));
        item.put("network", state.path("network"));
        return item;
    }

    private void waitUntilStopped(String name) throws Exception {
        for (int i = 0; i < 30; i++) {
            try {
                JsonNode inst = incus.metadata("/1.0/instances/" + name);
                if ("stopped".equalsIgnoreCase(inst.path("status").asText(""))) {
                    return;
                }
            } catch (Exception ignored) {
                // instance may already be gone; deletion will confirm
            }
            Thread.sleep(1000);
        }
    }

    private String extractIp(JsonNode inst, JsonNode state) {
        JsonNode dev = inst.path("expanded_devices").path("eth0").path("ipv4.address");
        if (dev.isTextual()) {
            return dev.asText();
        }
        JsonNode addrs = state.path("network").path("eth0").path("addresses");
        if (addrs.isArray()) {
            for (JsonNode addr : addrs) {
                if ("inet".equals(addr.path("family").asText())) {
                    return addr.path("address").asText();
                }
            }
        }
        return "";
    }
}
