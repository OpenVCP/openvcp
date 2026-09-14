package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.database.entity.SnapshotEntity;
import org.openvcp.manager.database.repository.SnapshotRepository;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Manages the snapshots of each LXC/VM instance. The physical snapshot is
 * created by Incus (with optional expiration); OpenVCP keeps metadata in
 * PostgreSQL (retention, description, status).
 */
@RestController
@RequestMapping("/api/v1/instances")
public class SnapshotController {

    private final IncusClient incus;
    private final SnapshotRepository snapshotRepository;

    public SnapshotController(IncusClient incus, SnapshotRepository snapshotRepository) {
        this.incus = incus;
        this.snapshotRepository = snapshotRepository;
    }

    @GetMapping("/{name}/snapshots")
    public Map<String, Object> list(@PathVariable("name") String name) throws Exception {
        List<SnapshotEntity> dbSnaps = snapshotRepository.findByInstanceId(name);

        Map<String, JsonNode> incusSnaps = new LinkedHashMap<>();
        JsonNode urls = incus.metadata("/1.0/instances/" + name + "/snapshots");
        for (JsonNode url : urls) {
            String snap = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            incusSnaps.put(snap, incus.metadata("/1.0/instances/" + name + "/snapshots/" + snap));
        }

        List<Map<String, Object>> result = new ArrayList<>();
        java.util.Set<String> seen = new java.util.LinkedHashSet<>();

        for (SnapshotEntity e : dbSnaps) {
            JsonNode incus = incusSnaps.get(e.getIncusSnapshotName());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", e.getIncusSnapshotName());
            item.put("name", e.getIncusSnapshotName());
            item.put("description", e.getDescription() != null ? e.getDescription() : "");
            item.put("createdAt", incus != null
                ? incus.path("created_at").asText(e.getCreatedAt() != null ? e.getCreatedAt().toString() : "")
                : (e.getCreatedAt() != null ? e.getCreatedAt().toString() : ""));
            item.put("expiresAt", incus != null
                ? incus.path("expires_at").asText(e.getExpiresAt() != null ? e.getExpiresAt().toString() : "")
                : (e.getExpiresAt() != null ? e.getExpiresAt().toString() : ""));
            item.put("stateful", incus != null && incus.path("stateful").asBoolean(false));
            item.put("status", incus != null ? e.getStatus() : "missing");
            result.add(item);
            seen.add(e.getIncusSnapshotName());
        }

        for (Map.Entry<String, JsonNode> entry : incusSnaps.entrySet()) {
            if (seen.contains(entry.getKey())) {
                continue;
            }
            JsonNode detail = entry.getValue();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", entry.getKey());
            item.put("name", entry.getKey());
            item.put("description", "");
            item.put("createdAt", detail.path("created_at").asText(""));
            item.put("expiresAt", detail.path("expires_at").asText(""));
            item.put("stateful", detail.path("stateful").asBoolean(false));
            item.put("status", "active");
            result.add(item);
        }

        return Map.of("data", result);
    }

    @PostMapping("/{name}/snapshots")
    public Map<String, Object> create(@PathVariable("name") String name,
                                      @RequestBody Map<String, String> body) throws Exception {
        String snapName = body.get("name");
        String description = body.get("description");
        String expiresAt = body.get("expires_at");

        StringBuilder payload = new StringBuilder("{\"name\":\"").append(snapName).append("\"");
        if (expiresAt != null && !expiresAt.isBlank()) {
            payload.append(",\"expires_at\":\"").append(expiresAt).append("\"");
        }
        payload.append("}");

        // Wait for the snapshot to exist before persisting metadata, so a
        // subsequent restore/delete issued right away never races a 404.
        incus.postAndWait("/1.0/instances/" + name + "/snapshots", payload.toString());

        SnapshotEntity entity = new SnapshotEntity();
        entity.setInstanceId(name);
        entity.setName(snapName);
        entity.setDescription(description);
        entity.setStatus("active");
        entity.setIncusSnapshotName(snapName);
        if (expiresAt != null && !expiresAt.isBlank()) {
            entity.setExpiresAt(OffsetDateTime.parse(expiresAt));
        }
        snapshotRepository.save(entity);

        return Map.of("message", "Snapshot created");
    }

    @PostMapping("/{name}/snapshots/{snap}/restore")
    public Map<String, Object> restore(@PathVariable("name") String name,
                                       @PathVariable("snap") String snap) throws Exception {
        // This Incus release exposes snapshot restore as PUT /1.0/instances/{name}
        // with a "restore" key (the /snapshots/{snap}/restore subresource is 404).
        incus.put("/1.0/instances/" + name, "{\"restore\":\"" + snap + "\"}");
        return Map.of("message", "Snapshot restore started");
    }

    @DeleteMapping("/{name}/snapshots/{snap}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("name") String name,
                                      @PathVariable("snap") String snap) throws Exception {
        try {
            incus.delete("/1.0/instances/" + name + "/snapshots/" + snap);
        } catch (Exception e) {
            if (!e.getMessage().contains("404")) {
                throw e;
            }
        }
        snapshotRepository.deleteByInstanceIdAndIncusSnapshotName(name, snap);
        return Map.of("message", "Snapshot deleted");
    }
}
