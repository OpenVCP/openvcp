package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lists the host's networks (bridges and physical interfaces) from Incus.
 */
@RestController
@RequestMapping("/api/v1/networks")
public class NetworkController {

    private final IncusClient incus;

    public NetworkController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode urls = incus.metadata("/1.0/networks");
        List<Map<String, Object>> result = new ArrayList<>();

        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode net = incus.metadata("/1.0/networks/" + name);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", name);
            item.put("name", name);
            item.put("type", net.path("type").asText(""));
            item.put("cidr", net.path("config").path("ipv4.address").asText(""));
            item.put("status", net.path("status").asText("").toLowerCase());
            result.add(item);
        }

        return Map.of("data", result);
    }
}
