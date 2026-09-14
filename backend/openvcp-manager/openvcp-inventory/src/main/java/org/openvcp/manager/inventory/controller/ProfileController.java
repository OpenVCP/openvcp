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
 * Lists the Incus profiles available for instance configuration.
 */
@RestController
@RequestMapping("/api/v1/profiles")
public class ProfileController {

    private final IncusClient incus;

    public ProfileController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode urls = incus.metadata("/1.0/profiles");
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", name);
            result.add(item);
        }
        return Map.of("data", result);
    }
}