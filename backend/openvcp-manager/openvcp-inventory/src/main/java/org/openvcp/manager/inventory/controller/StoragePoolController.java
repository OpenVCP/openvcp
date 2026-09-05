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
 * Lists the host's storage pools from Incus.
 */
@RestController
@RequestMapping("/api/v1/storage-pools")
public class StoragePoolController {

    private final IncusClient incus;

    public StoragePoolController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode urls = incus.metadata("/1.0/storage-pools");
        List<Map<String, Object>> result = new ArrayList<>();

        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode pool = incus.metadata("/1.0/storage-pools/" + name);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", name);
            item.put("name", name);
            item.put("driver", pool.path("driver").asText(""));
            item.put("totalBytes", 0L);
            item.put("usedBytes", 0L);
            item.put("status", pool.path("status").asText("").toLowerCase());
            result.add(item);
        }

        return Map.of("data", result);
    }
}
