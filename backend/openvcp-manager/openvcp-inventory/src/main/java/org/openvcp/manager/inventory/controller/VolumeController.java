package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Storage volumes within a storage pool.
 */
@RestController
@RequestMapping("/api/v1/storage-pools")
public class VolumeController {

    private final IncusClient incus;

    public VolumeController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping("/{pool}/volumes")
    public Map<String, Object> list(@PathVariable("pool") String pool) throws Exception {
        JsonNode urls = incus.metadata("/1.0/storage-pools/" + pool + "/volumes/custom");
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode vol = incus.metadata("/1.0/storage-pools/" + pool + "/volumes/custom/" + name);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", name);
            item.put("name", name);
            item.put("pool", pool);
            item.put("type", vol.path("type").asText(""));
            item.put("size", vol.path("config").path("size").asText(""));
            item.put("usedBy", vol.path("used_by").size());
            result.add(item);
        }
        return Map.of("data", result);
    }

    @PostMapping("/{pool}/volumes")
    public Map<String, Object> create(@PathVariable("pool") String pool,
                                      @RequestBody Map<String, String> body) throws Exception {
        String name = body.get("name");
        String size = body.getOrDefault("size", "10GiB");
        String payload = String.format(
            "{\"name\":\"%s\",\"type\":\"custom\",\"config\":{\"size\":\"%s\"}}", name, size);
        incus.post("/1.0/storage-pools/" + pool + "/volumes/custom", payload);
        return Map.of("message", "Volume created");
    }

    @DeleteMapping("/{pool}/volumes/{name}")
    public Map<String, Object> delete(@PathVariable("pool") String pool,
                                      @PathVariable("name") String name) throws Exception {
        incus.delete("/1.0/storage-pools/" + pool + "/volumes/custom/" + name);
        return Map.of("message", "Volume deleted");
    }
}
