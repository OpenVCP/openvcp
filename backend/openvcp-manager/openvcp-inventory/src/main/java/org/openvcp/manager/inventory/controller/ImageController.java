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
 * Lists the images available in Incus (for instance creation).
 * Supports filtering by image type: container | virtual-machine.
 */
@RestController
@RequestMapping("/api/v1/images")
public class ImageController {

    private final IncusClient incus;

    public ImageController(IncusClient incus) {
        this.incus = incus;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "type", required = false) String type) throws Exception {
        JsonNode urls = incus.metadata("/1.0/images");
        List<Map<String, Object>> result = new ArrayList<>();

        for (JsonNode url : urls) {
            String fingerprint = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            JsonNode img = incus.metadata("/1.0/images/" + fingerprint);
            String imgType = img.path("type").asText("container");

            if (type != null && !type.isBlank() && !type.equals(imgType)) {
                continue;
            }

            String alias = "";
            JsonNode aliases = img.path("aliases");
            if (aliases.isArray() && aliases.size() > 0) {
                alias = aliases.get(0).path("name").asText("");
            }
            String os = img.path("properties").path("os").asText("");
            String release = img.path("properties").path("release").asText("");
            String name = !alias.isBlank()
                ? alias
                : (!os.isBlank() ? os + (release.isBlank() ? "" : " " + release) : img.path("description").asText(""));

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", fingerprint);
            item.put("fingerprint", fingerprint);
            item.put("name", name);
            item.put("type", imgType);
            item.put("description", img.path("description").asText(""));
            item.put("architecture", img.path("architecture").asText(""));
            item.put("createdAt", img.path("created_at").asText(""));
            result.add(item);
        }
        return Map.of("data", result);
    }
}
