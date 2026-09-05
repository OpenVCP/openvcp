package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lists the host's LXC/VM instances (source of truth: Incus).
 * Supports filtering by type: container | virtual-machine.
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
