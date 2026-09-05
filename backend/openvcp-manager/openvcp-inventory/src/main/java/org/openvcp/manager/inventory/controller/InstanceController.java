package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
 * Supports filtering by type: container | virtual-machine, plus lifecycle
 * operations (create, start, stop, restart, reset, delete, snapshot).
 */
@RestController
@RequestMapping("/api/v1/instances")
public class InstanceController {

    private final IncusClient incus;

    public InstanceController(IncusClient incus) {
        this.incus = incus;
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

    @PostMapping
    public Map<String, Object> create(@RequestBody Map<String, String> body) throws Exception {
        String name = body.get("name");
        String image = body.getOrDefault("image", "images:rockylinux/10");
        String type = body.getOrDefault("type", "container");
        boolean isFingerprint = image.matches("[0-9a-f]{64}");
        String source = isFingerprint
            ? String.format("{\"type\":\"image\",\"fingerprint\":\"%s\"}", image)
            : String.format("{\"type\":\"image\",\"alias\":\"%s\"}", image);
        String payload = String.format("{\"name\":\"%s\",\"type\":\"%s\",\"source\":%s}", name, type, source);
        incus.post("/1.0/instances", payload);
        return Map.of("message", "Instance creation started");
    }

    @PostMapping("/{name}/start")
    public Map<String, Object> start(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"start\"}");
        return Map.of("message", "Instance started");
    }

    @PostMapping("/{name}/stop")
    public Map<String, Object> stop(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"stop\"}");
        return Map.of("message", "Instance stopped");
    }

    @PostMapping("/{name}/restart")
    public Map<String, Object> restart(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\"}");
        return Map.of("message", "Instance restarted");
    }

    @PostMapping("/{name}/reset")
    public Map<String, Object> reset(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\",\"force\":true}");
        return Map.of("message", "Instance reset");
    }

    @PostMapping("/{name}/delete")
    public Map<String, Object> delete(@PathVariable("name") String name) throws Exception {
        incus.delete("/1.0/instances/" + name);
        return Map.of("message", "Instance deleted");
    }

    @PostMapping("/{name}/snapshot")
    public Map<String, Object> snapshot(@PathVariable("name") String name,
                                        @RequestBody(required = false) Map<String, String> body) throws Exception {
        String snapName = body == null ? null : body.get("name");
        String payload = snapName == null || snapName.isBlank()
            ? "{\"name\":\"snap-" + System.currentTimeMillis() + "\"}"
            : "{\"name\":\"" + snapName + "\"}";
        incus.post("/1.0/instances/" + name + "/snapshots", payload);
        return Map.of("message", "Snapshot created");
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
