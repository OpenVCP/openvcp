package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.StoragePoolEntity;
import org.openvcp.manager.database.repository.StoragePoolRepository;
import org.openvcp.manager.inventory.service.IncusClient;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Storage pools backed by the real Incus storage API.
 *
 * <p>Supported drivers: dir and zfs are local; NFS is implemented as a
 * <em>dir</em> pool sourced from an NFS mount performed by the manager;
 * ceph targets the Incus ceph driver. Every failure is surfaced verbatim so
 * the UI never pretends a pool was created.
 */
@RestController
@RequestMapping("/api/v1/storage-pools")
public class StoragePoolController {

    private final IncusClient incus;
    private final StoragePoolRepository repository;
    private final ObjectMapper mapper = new ObjectMapper();

    public StoragePoolController(IncusClient incus, StoragePoolRepository repository) {
        this.incus = incus;
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        JsonNode urls = incus.metadata("/1.0/storage-pools");
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode url : urls) {
            String name = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            result.add(toDto(name, incus.metadata("/1.0/storage-pools/" + name)));
        }
        return Map.of("data", result);
    }

    @GetMapping("/{name}")
    public Map<String, Object> get(@PathVariable("name") String name) throws Exception {
        return toDto(name, incus.metadata("/1.0/storage-pools/" + name));
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        String name = body.get("name") == null ? "" : body.get("name").toString();
        if (name.isBlank()) {
            throw new IllegalArgumentException("Pool name is required");
        }
        String driver = body.get("driver") == null ? "dir" : body.get("driver").toString();
        String description = body.get("description") == null ? "" : body.get("description").toString();
        String cluster = body.get("cluster") == null ? null : body.get("cluster").toString();
        String zone = body.get("zone") == null ? null : body.get("zone").toString();

        Map<String, Object> pool = new LinkedHashMap<>();
        pool.put("name", name);
        pool.put("driver", driver);
        pool.put("description", description);

        Map<String, String> config = new LinkedHashMap<>();
        if ("nfs".equalsIgnoreCase(driver)) {
            String server = body.get("nfsServer") == null ? "" : body.get("nfsServer").toString();
            String share = body.get("nfsShare") == null ? "" : body.get("nfsShare").toString();
            if (server.isBlank() || share.isBlank()) {
                throw new IllegalArgumentException("NFS requires a server and a share");
            }
            String source = mountNfs(name, server, share);
            config.put("source", source);
            pool.put("driver", "dir");
        } else {
            if (body.get("source") != null && !body.get("source").toString().isBlank()) {
                config.put("source", body.get("source").toString());
            }
        }
        pool.put("config", config);

        try {
            incus.post("/1.0/storage-pools", mapper.writeValueAsString(pool));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to create pool: " + ex.getMessage());
        }

        StoragePoolEntity meta = repository.findByName(name).orElseGet(StoragePoolEntity::new);
        meta.setName(name);
        meta.setDriver(driver.toLowerCase());
        meta.setCluster(cluster);
        meta.setZone(zone);
        meta.setDescription(description);
        meta.setSource(config.get("source"));
        repository.save(meta);

        return Map.of("message", "Storage pool created");
    }

    @PutMapping("/{name}")
    @Transactional
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        JsonNode pool = incus.metadata("/1.0/storage-pools/" + name);
        Map<String, Object> update = new LinkedHashMap<>();
        update.put("name", name);
        @SuppressWarnings("unchecked")
        Map<String, Object> config = mapper.convertValue(pool.path("config"), Map.class);
        update.put("config", config);
        if (body.get("description") != null) {
            update.put("description", body.get("description").toString());
        }
        try {
            incus.put("/1.0/storage-pools/" + name, mapper.writeValueAsString(update));
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to update pool: " + ex.getMessage());
        }
        repository.findByName(name).ifPresent(meta -> {
            if (body.get("description") != null) meta.setDescription(body.get("description").toString());
            if (body.get("cluster") != null) meta.setCluster(body.get("cluster").toString());
            if (body.get("zone") != null) meta.setZone(body.get("zone").toString());
            repository.save(meta);
        });
        return Map.of("message", "Storage pool updated");
    }

    @DeleteMapping("/{name}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("name") String name) {
        try {
            incus.delete("/1.0/storage-pools/" + name);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to delete pool: " + ex.getMessage());
        }
        repository.findByName(name).ifPresent(repository::delete);
        return Map.of("message", "Storage pool deleted");
    }

    @GetMapping("/{name}/resources")
    public Map<String, Object> resources(@PathVariable("name") String name) throws Exception {
        JsonNode res = incus.metadata("/1.0/storage-pools/" + name + "/resources");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("totalBytes", res.path("space").path("total").asLong(0));
        m.put("usedBytes", res.path("space").path("used").asLong(0));
        m.put("inodesTotal", res.path("inodes").path("total").asLong(0));
        m.put("inodesUsed", res.path("inodes").path("used").asLong(0));
        return m;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }

    private Map<String, Object> toDto(String name, JsonNode pool) throws Exception {
        Map<String, Object> item = new LinkedHashMap<>();
        String driver = pool.path("driver").asText("");
        item.put("id", name);
        item.put("name", name);
        item.put("driver", driver);
        item.put("type", isDistributed(driver) ? "distributed" : "local");
        item.put("status", pool.path("status").asText("").toLowerCase());
        item.put("source", pool.path("config").path("source").asText(""));
        item.put("description", pool.path("description").asText(""));

        StoragePoolEntity meta = repository.findByName(name).orElse(null);
        item.put("cluster", meta != null ? meta.getCluster() : null);
        item.put("zone", meta != null ? meta.getZone() : null);

        long total = 0;
        long used = 0;
        try {
            JsonNode res = incus.metadata("/1.0/storage-pools/" + name + "/resources");
            total = res.path("space").path("total").asLong(0);
            used = res.path("space").path("used").asLong(0);
        } catch (Exception ignore) {
            // pool may temporarily reject /resources; report zero
        }
        item.put("totalBytes", total);
        item.put("usedBytes", used);
        return item;
    }

    private boolean isDistributed(String driver) {
        return "nfs".equalsIgnoreCase(driver) || "ceph".equalsIgnoreCase(driver)
            || "cephfs".equalsIgnoreCase(driver);
    }

    private String mountNfs(String poolName, String server, String share) throws Exception {
        Path mountPoint = Path.of("/mnt/openvcp/" + poolName);
        Files.createDirectories(mountPoint);
        ProcessBuilder pb = new ProcessBuilder(
            "mount", "-t", "nfs", "-o", "timeo=10,retrans=1", server + ":" + share, mountPoint.toString());
        pb.redirectErrorStream(true);
        Process process = pb.start();
        String output = new String(process.getInputStream().readAllBytes());
        if (!process.waitFor(30, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            throw new IllegalArgumentException("NFS mount timed out for " + server + ":" + share);
        }
        if (process.exitValue() != 0) {
            throw new IllegalArgumentException("NFS mount failed for " + server + ":" + share + ": " + output.trim());
        }
        // Incus only accepts an empty source directory for a dir pool; the NFS
        // share root may already contain files, so point the pool at a dedicated
        // (empty) subdirectory instead of the mount root.
        Path poolSource = mountPoint.resolve("openvcp-pool");
        Files.createDirectories(poolSource);
        return poolSource.toString();
    }
}