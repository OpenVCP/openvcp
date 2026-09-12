package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Reusable instance templates (Incus images) with import/export of template
 * archives. Uploads proxy the raw archive to Incus (same behaviour as
 * {@code incus image import}); downloads stream the Incus image export back
 * to the browser as a compressible tarball.
 */
@RestController
@RequestMapping("/api/v1/templates")
public class TemplateController {

    private final IncusClient incus;
    private final ObjectMapper mapper = new ObjectMapper();
    private final TelemetryService telemetry;

    public TemplateController(IncusClient incus, TelemetryService telemetry) {
        this.incus = incus;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(value = "type", required = false) String type) throws Exception {
        JsonNode urls = incus.metadata("/1.0/images");
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode url : urls) {
            String fingerprint = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            fingerprint = fingerprint.contains("?") ? fingerprint.substring(0, fingerprint.indexOf('?')) : fingerprint;
            JsonNode img = incus.metadata("/1.0/images/" + fingerprint);
            String imgType = img.path("type").asText("container");
            if (type != null && !type.isBlank() && !type.equals(imgType)) {
                continue;
            }

            String alias = firstAlias(img);
            String os = img.path("properties").path("os").asText("");
            String release = img.path("properties").path("release").asText("");
            String variant = img.path("properties").path("variant").asText("");
            String name = !alias.isBlank()
                ? alias
                : (!os.isBlank() ? os + (!release.isBlank() ? " " + release : "") : img.path("description").asText(""));

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", fingerprint);
            item.put("fingerprint", fingerprint);
            item.put("name", name);
            item.put("alias", alias);
            item.put("type", imgType);
            item.put("os", os);
            item.put("release", release);
            item.put("variant", variant);
            item.put("architecture", img.path("architecture").asText(""));
            item.put("size", img.path("size").asLong(0));
            item.put("description", img.path("properties").path("description").asText(img.path("description").asText("")));
            item.put("autoUpdate", img.path("auto_update").asBoolean(false));
            item.put("createdAt", img.path("created_at").asText(""));
            item.put("uploadedAt", img.path("uploaded_at").asText(""));
            item.put("lastUsedAt", img.path("last_used_at").asText(""));
            item.put("public", img.path("public").asBoolean(false));
            result.add(item);
        }
        result.sort((a, b) -> String.valueOf(b.get("name")).compareToIgnoreCase(String.valueOf(a.get("name"))));
        return Map.of("data", result);
    }

    /**
     * Imports a template archive (unified tarball, squashfs, or split-pair
     * uploaded as a single of rootfs). The raw bytes are proxied to Incus with
     * the original filename.
     */
    @PostMapping("/upload")
    public Map<String, Object> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "name", required = false) String name,
                                      @RequestParam(value = "os", required = false) String os,
                                      @RequestParam(value = "release", required = false) String release,
                                      @RequestParam(value = "variant", required = false) String variant,
                                      @RequestParam(value = "description", required = false) String description) throws Exception {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Template file is required");
        }
        String fileName = file.getOriginalFilename() == null ? "template.tar.gz" : file.getOriginalFilename();
        JsonNode response;
        try {
            response = incus.uploadImage("/1.0/images?project=default", file.getBytes(), fileName);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to upload template to Incus: " + ex.getMessage());
        }

        String fingerprint;
        try {
            fingerprint = extractFingerprint(response);
        } catch (Exception ex) {
            throw new IllegalArgumentException(
                "Incus could not import this template file: " + ex.getMessage());
        }
        if (fingerprint == null || fingerprint.isBlank()) {
            throw new IllegalArgumentException("Incus accepted the upload but returned no fingerprint");
        }

        String displayName = name != null && !name.isBlank() ? name : fileName;
        Map<String, Object> props = new LinkedHashMap<>();
        if (description != null && !description.isBlank()) props.put("description", description);
        String properties = inferOs(fileName, os);
        if (properties != null) props.put("os", properties);
        if (release != null && !release.isBlank()) props.put("release", release);
        if (variant != null && !variant.isBlank()) props.put("variant", variant);
        if (!props.isEmpty()) {
            try {
                incus.patch("/1.0/images/" + fingerprint + "?project=default",
                    mapper.writeValueAsString(Map.of("properties", props)));
            } catch (Exception ignored) {
                // properties are best-effort metadata
            }
        }

        try {
            incus.post("/1.0/images/aliases?project=default",
                mapper.writeValueAsString(Map.of(
                    "name", displayName,
                    "target", fingerprint,
                    "description", "OpenVCP template " + displayName)));
        } catch (Exception ex) {
            // collision with an existing alias is not fatal
        }

        telemetry.task("template.upload", "success", 100, displayName, "template");
        telemetry.event("template", "info", "openvcp-manager",
            "Template uploaded: " + displayName + " (" + fingerprint.substring(0, 12) + ")", fingerprint);
        telemetry.audit("openvcp", "upload-template", displayName, "success");
        return Map.of("message", "Template uploaded", "fingerprint", fingerprint, "name", displayName);
    }

    /** Streams the template archive back to the browser as an attachment. */
    @GetMapping("/{fingerprint}/download")
    public ResponseEntity<byte[]> download(@PathVariable("fingerprint") String fingerprint) throws Exception {
        JsonNode img = incus.metadata("/1.0/images/" + fingerprint + "?project=default");
        String alias = firstAlias(img);
        String fileName = (alias != null && !alias.isBlank() ? alias : fingerprint)
            + ".tar.gz";
        byte[] bytes;
        try {
            bytes = incus.rawGet("/1.0/images/" + fingerprint + "/export?project=default&public=1&compression=gzip");
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to export template: " + ex.getMessage());
        }
        telemetry.event("template", "info", "openvcp-manager",
            "Template downloaded: " + fileName, fingerprint);
        telemetry.audit("openvcp", "download-template", fileName, "success");
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename*=UTF-8''" + URLEncoder.encode(fileName, StandardCharsets.UTF_8))
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .body(bytes);
    }

    /** Creates a friendlier alias for an existing template. */
    @PostMapping("/{fingerprint}/aliases")
    public Map<String, Object> createAlias(@PathVariable("fingerprint") String fingerprint,
                                           @RequestBody Map<String, String> body) throws Exception {
        String aliasName = body.get("name");
        if (aliasName == null || aliasName.isBlank()) {
            throw new IllegalArgumentException("Alias name is required");
        }
        incus.post("/1.0/images/aliases?project=default",
            mapper.writeValueAsString(Map.of(
                "name", aliasName,
                "target", fingerprint,
                "description", body.getOrDefault("description", "OpenVCP template alias"))));
        telemetry.audit("openvcp", "create-template-alias", aliasName, "success");
        return Map.of("message", "Alias created", "name", aliasName);
    }

    @DeleteMapping("/{fingerprint}")
    public Map<String, Object> delete(@PathVariable("fingerprint") String fingerprint) throws Exception {
        try {
            incus.delete("/1.0/images/" + fingerprint + "?project=default");
        } catch (Exception ex) {
            throw new IllegalArgumentException("Failed to delete template: " + ex.getMessage());
        }
        telemetry.event("template", "warning", "openvcp-manager",
            "Template deleted: " + fingerprint.substring(0, 12), fingerprint);
        telemetry.audit("openvcp", "delete-template", fingerprint, "success");
        return Map.of("message", "Template deleted", "fingerprint", fingerprint);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }

    private String extractFingerprint(JsonNode response) throws Exception {
        JsonNode md = response.path("metadata");
        String sync = md.path("fingerprint").asText("");
        if (!sync.isBlank()) {
            return sync;
        }
        String operation = response.path("operation").asText("");
        if (operation != null && !operation.isBlank()) {
            JsonNode done = incus.waitForOperation(operation);
            // Image imports report the fingerprint in different places depending
            // on Incus version: operation body -> result, or result.fingerprints
            // (multi-file), or the operation's own metadata dict.
            JsonNode result = done.path("metadata").path("result");
            String single = result.path("fingerprint").asText("");
            if (!single.isBlank()) {
                return single;
            }
            JsonNode ownMeta = done.path("metadata").path("metadata");
            String own = ownMeta.path("fingerprint").asText("");
            if (!own.isBlank()) {
                return own;
            }
            JsonNode fingerprints = result.path("fingerprints");
            if (fingerprints.isArray() && fingerprints.size() > 0) {
                return fingerprints.get(0).asText("");
            }
        }
        // Last resort: the import operation is complete, so the freshly added
        // image is the one with the most recent upload date.
        String newest = newestImageFingerprint();
        if (!newest.isBlank()) {
            return newest;
        }
        return "";
    }

    /** Returns the fingerprint of the most recently uploaded image, if any. */
    private String newestImageFingerprint() throws Exception {
        JsonNode urls = incus.metadata("/1.0/images?project=default");
        String bestFp = "";
        long bestDate = -1;
        if (urls == null || !urls.isArray()) {
            return "";
        }
        for (JsonNode url : urls) {
            String fp = url.asText().substring(url.asText().lastIndexOf('/') + 1);
            try {
                JsonNode img = incus.metadata("/1.0/images/" + fp + "?project=default");
                String uploaded = img.path("uploaded_at").asText("");
                long date;
                try {
                    date = java.time.Instant.parse(uploaded).toEpochMilli();
                } catch (Exception ex) {
                    date = 0;
                }
                if (date > bestDate) {
                    bestDate = date;
                    bestFp = fp;
                }
            } catch (Exception ignored) {
            }
        }
        return bestFp;
    }

    private String firstAlias(JsonNode img) {
        JsonNode aliases = img.path("aliases");
        if (aliases.isArray() && aliases.size() > 0) {
            return aliases.get(0).path("name").asText("");
        }
        return "";
    }

    private String inferOs(String fileName, String explicit) {
        if (explicit != null && !explicit.isBlank()) {
            return explicit;
        }
        String lower = fileName.toLowerCase();
        for (String os : List.of("ubuntu", "debian", "rockylinux", "rocky", "almalinux", "centos",
            "alpine", "fedora", "opensuse", "archlinux", "flatcar")) {
            if (lower.contains(os)) {
                if (os.equals("rocky") || os.equals("rockylinux")) {
                    return "Rocky Linux";
                }
                if (os.equals("almalinux")) {
                    return "AlmaLinux";
                }
                if (os.equals("archlinux")) {
                    return "Arch Linux";
                }
                if (os.equals("opensuse")) {
                    return "openSUSE";
                }
                return Character.toUpperCase(os.charAt(0)) + os.substring(1);
            }
        }
        return null;
    }
}