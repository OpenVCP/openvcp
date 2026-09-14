package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Lists and manages the host's LXC/VM instances (source of truth: Incus).
 * Supports filtering by type, lifecycle operations, create (with full config),
 * and reading/updating an instance's configuration.
 */
@RestController
@RequestMapping("/api/v1/instances")
public class InstanceController {

    private final IncusClient incus;
    private final ObjectMapper mapper = new ObjectMapper();
    private final TelemetryService telemetry;

    public InstanceController(IncusClient incus, TelemetryService telemetry) {
        this.incus = incus;
        this.telemetry = telemetry;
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

    @GetMapping("/{name}")
    public Map<String, Object> get(@PathVariable("name") String name) throws Exception {
        JsonNode inst = incus.metadata("/1.0/instances/" + name);
        JsonNode state = incus.metadata("/1.0/instances/" + name + "/state");

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", name);
        item.put("name", name);
        item.put("type", inst.path("type").asText("container"));
        item.put("status", inst.path("status").asText("").toLowerCase());
        item.put("cpu", inst.path("config").path("limits.cpu").asText(""));
        item.put("memory", inst.path("config").path("limits.memory").asText(""));
        item.put("description", inst.path("description").asText(""));
        item.put("profiles", inst.path("profiles"));
        item.put("config", inst.path("config"));
        item.put("devices", inst.path("devices"));
        item.put("ip", extractIp(inst, state));
        return item;
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody Map<String, Object> body) throws Exception {
        String name = asString(body.get("name"));
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Instance name is required");
        }
        String image = asString(body.getOrDefault("image", "images:rockylinux/10"));
        String type = asString(body.getOrDefault("type", "container"));

        Map<String, Object> source = resolveImageSource(body, image);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", name);
        payload.put("type", type);
        payload.put("source", source);

        Map<String, Object> config = buildConfig(body);
        if (!config.isEmpty()) {
            payload.put("config", config);
        }

        Map<String, Object> devices = buildDevices(body);
        if (!devices.isEmpty()) {
            payload.put("devices", devices);
        }

        List<String> profiles = extractProfiles(body);
        if (!profiles.isEmpty()) {
            payload.put("profiles", profiles);
        }

        if (body.get("description") != null) {
            payload.put("description", body.get("description").toString());
        }

        try {
            incus.postAndWait("/1.0/instances", mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalStateException("Instance creation failed: " + rootMessage(ex), ex);
        }

        boolean start = "true".equalsIgnoreCase(String.valueOf(body.getOrDefault("start", true)));
        if (start) {
            try {
                start(name);
            } catch (Exception ignored) {
                // instance is created even if power-on fails
            }
        }

        telemetry.task("instance.create", "success", 100, name, type);
        telemetry.event("instance", "info", "openvcp-manager", "Instance created: " + name, name);
        telemetry.audit("openvcp", "create", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Create " + type + " " + name);
        return Map.of("message", "Instance created", "id", name);
    }

    @PutMapping("/{name}")
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        JsonNode current = incus.metadata("/1.0/instances/" + name);

        Map<String, Object> payload = new LinkedHashMap<>();

        Map<String, Object> config = configDeltas(current, body);
        if (!config.isEmpty()) {
            payload.put("config", config);
        }

        Map<String, Object> devices = mergeDeviceUpdates(current, body);
        if (!devices.isEmpty()) {
            payload.put("devices", devices);
        }

        if (body.get("description") != null) {
            payload.put("description", body.get("description").toString());
        }

        List<String> profiles = extractProfiles(body);
        if (!profiles.isEmpty()) {
            payload.put("profiles", profiles);
        }

        try {
            incus.patch("/1.0/instances/" + name, mapper.writeValueAsString(payload));
        } catch (Exception ex) {
            throw new IllegalStateException("Instance update failed: " + rootMessage(ex), ex);
        }
        telemetry.task("instance.update", "success", 100, name, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance configuration updated: " + name, name);
        telemetry.audit("openvcp", "update", name, "success");
        return Map.of("message", "Instance updated");
    }

    private Map<String, Object> buildDevices(Map<String, Object> body) {
        Map<String, Object> devices = new LinkedHashMap<>();

        if ((body.get("pool") != null && !body.get("pool").toString().isBlank())
            || (body.get("disk") != null && !body.get("disk").toString().isBlank())) {
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("type", "disk");
            root.put("path", "/");
            root.put("pool", body.get("pool") != null && !body.get("pool").toString().isBlank()
                ? body.get("pool").toString() : "default");
            if (body.get("disk") != null && !body.get("disk").toString().isBlank()) {
                root.put("size", numericOr(body.get("disk")) + "GiB");
            }
            devices.put("root", root);
        }

        if (body.get("network") != null && !body.get("network").toString().isBlank()) {
            Map<String, Object> eth0 = new LinkedHashMap<>();
            eth0.put("type", "nic");
            eth0.put("network", body.get("network").toString());
            if (body.get("ip") != null && !body.get("ip").toString().isBlank()) {
                eth0.put("ipv4.address", body.get("ip").toString());
            }
            if (body.get("ipv6") != null && !body.get("ipv6").toString().isBlank()) {
                eth0.put("ipv6.address", body.get("ipv6").toString());
            }
            if (body.get("mac") != null && !body.get("mac").toString().isBlank()) {
                eth0.put("hwaddr", body.get("mac").toString());
            }
            devices.put("eth0", eth0);
        }

        return devices;
    }

    /** Maps the request body into Incus instance config keys. */
    private Map<String, Object> buildConfig(Map<String, Object> body) {
        Map<String, Object> config = new LinkedHashMap<>();

        if (body.get("cpu") != null && !body.get("cpu").toString().isBlank()) {
            config.put("limits.cpu", asString(body.get("cpu")));
        }
        if (body.get("cpuQuota") != null && !body.get("cpuQuota").toString().isBlank()) {
            config.put("limits.cpu.allowance", numericOr(body.get("cpuQuota")) + "%");
        }
        if (body.get("cpuPriority") != null && !body.get("cpuPriority").toString().isBlank()) {
            config.put("limits.cpu.priority", asString(body.get("cpuPriority")));
        }
        if (body.get("processes") != null && !body.get("processes").toString().isBlank()) {
            config.put("limits.processes", asString(body.get("processes")));
        }
        if (body.get("memory") != null && !body.get("memory").toString().isBlank()) {
            config.put("limits.memory", asString(body.get("memory")));
        }
        if (body.get("memoryEnforce") != null && !body.get("memoryEnforce").toString().isBlank()) {
            config.put("limits.memory.enforce", asString(body.get("memoryEnforce")));
        }
        if (body.get("swap") != null) {
            config.put("limits.memory.swap", body.get("swap").toString().toLowerCase());
        }
        if (body.get("privileged") != null) {
            config.put("security.privileged", body.get("privileged").toString());
        }
        if (body.get("nesting") != null) {
            config.put("security.nesting", body.get("nesting").toString());
        }
        if (body.get("idmapIsolated") != null) {
            config.put("security.idmap.isolated", body.get("idmapIsolated").toString());
        }
        if (body.get("syscallsAllow") != null && !body.get("syscallsAllow").toString().isBlank()) {
            config.put("security.syscalls.allow", asString(body.get("syscallsAllow")));
        }
        if (body.get("syscallsDeny") != null && !body.get("syscallsDeny").toString().isBlank()) {
            config.put("security.syscalls.deny", asString(body.get("syscallsDeny")));
        }
        if (body.get("autostart") != null) {
            config.put("boot.autostart", body.get("autostart").toString());
            if (body.get("autostartDelay") != null && !body.get("autostartDelay").toString().isBlank()) {
                config.put("boot.autostart.delay", body.get("autostartDelay").toString());
            }
            if (body.get("autostartPriority") != null && !body.get("autostartPriority").toString().isBlank()) {
                config.put("boot.autostart.priority", body.get("autostartPriority").toString());
            }
        }
        if (body.get("stopPriority") != null && !body.get("stopPriority").toString().isBlank()) {
            config.put("boot.stop.priority", asString(body.get("stopPriority")));
        }
        if (body.get("hostShutdownTimeout") != null && !body.get("hostShutdownTimeout").toString().isBlank()) {
            config.put("boot.host_shutdown_timeout", asString(body.get("hostShutdownTimeout")));
        }
        if (body.get("rawLxc") != null && !body.get("rawLxc").toString().isBlank()) {
            config.put("raw.lxc", asString(body.get("rawLxc")));
        }
        if (body.get("rawIdmap") != null && !body.get("rawIdmap").toString().isBlank()) {
            config.put("raw.idmap", asString(body.get("rawIdmap")));
        }
        if (body.get("rawApparmor") != null && !body.get("rawApparmor").toString().isBlank()) {
            config.put("raw.apparmor", asString(body.get("rawApparmor")));
        }
        if (body.get("rawSeccomp") != null && !body.get("rawSeccomp").toString().isBlank()) {
            config.put("raw.seccomp", asString(body.get("rawSeccomp")));
        }

        Object env = body.get("environment");
        if (env instanceof Map) {
            @SuppressWarnings("unchecked")
            Map<String, Object> envMap = (Map<String, Object>) env;
            envMap.forEach((k, v) -> config.put("environment." + k, String.valueOf(v)));
        } else if (env instanceof List) {
            @SuppressWarnings("unchecked")
            List<Object> envList = (List<Object>) env;
            for (Object item : envList) {
                if (item instanceof Map) {
                    Map<?, ?> kv = (Map<?, ?>) item;
                    Object key = kv.get("key");
                    Object value = kv.containsKey("value") ? kv.get("value") : "";
                    if (key != null) {
                        config.put("environment." + String.valueOf(key), String.valueOf(value));
                    }
                }
            }
        }

        if (body.get("cloudInitUserData") != null && !body.get("cloudInitUserData").toString().isBlank()) {
            config.put("cloud-init.user-data", body.get("cloudInitUserData").toString());
        }
        if (body.get("cloudInitNetworkConfig") != null && !body.get("cloudInitNetworkConfig").toString().isBlank()) {
            config.put("cloud-init.network-config", body.get("cloudInitNetworkConfig").toString());
        }
        if (body.get("cloudInitVendorData") != null && !body.get("cloudInitVendorData").toString().isBlank()) {
            config.put("cloud-init.vendor-data", body.get("cloudInitVendorData").toString());
        }

        return config;
    }

    /** Resolves a user supplied image reference to an Incus source object:
     *  full fingerprint, 12-hex prefix, prefix of a registered image, or alias. */
    private Map<String, Object> resolveImageSource(Map<String, Object> body, String image) throws Exception {
        Map<String, Object> source = new LinkedHashMap<>();
        source.put("type", "image");
        if (image.matches("[0-9a-f]{64}")) {
            source.put("fingerprint", image);
            return source;
        }
        if (image.matches("[0-9a-f]{12}")) {
            String resolved = resolveFingerprintPrefix(image);
            if (resolved != null) {
                source.put("fingerprint", resolved);
                return source;
            }
        }
        source.put("alias", image);
        return source;
    }

    /** Expands a short fingerprint prefix against the locally registered images. */
    private String resolveFingerprintPrefix(String prefix) throws Exception {
        JsonNode urls = incus.metadata("/1.0/images");
        List<String> found = new ArrayList<>();
        for (JsonNode url : urls) {
            String fp = url.asText();
            int idx = fp.lastIndexOf('/');
            fp = idx >= 0 ? fp.substring(idx + 1) : fp;
            if (fp.startsWith(prefix)) {
                found.add(fp);
            }
        }
        if (found.size() == 1) {
            return found.get(0);
        }
        return null;
    }

    private List<String> extractProfiles(Map<String, Object> body) {
        List<String> profiles = new ArrayList<>();
        if (body.get("profiles") instanceof List) {
            @SuppressWarnings("unchecked")
            List<Object> list = (List<Object>) body.get("profiles");
            for (Object o : list) {
                if (o != null && !o.toString().isBlank()) {
                    profiles.add(o.toString());
                }
            }
        } else {
            String single = asString(body.get("profiles"));
            if (single != null && !single.isBlank() && !"default".equals(single)) {
                profiles.add(single);
            }
        }
        return profiles;
    }

    private String asString(Object o) {
        return o == null ? null : o.toString();
    }

    private String numericOr(Object o) {
        String s = asString(o);
        if (s == null) {
            return "";
        }
        return s.replaceAll("[^0-9.]", "");
    }

    private String rootMessage(Throwable t) {
        Throwable cur = t;
        while (cur != null && (cur.getMessage() == null || cur.getMessage().isBlank())) {
            cur = cur.getCause();
        }
        return cur == null ? "unknown error" : cur.getMessage();
    }

    /** Builds the config delta for a partial update: keys to set (value) and
     *  keys to remove (empty string). Only keys the UI manages are touched. */
    private Map<String, Object> configDeltas(JsonNode current, Map<String, Object> body) {
        Map<String, Object> delta = new LinkedHashMap<>();

        setOrRemove(delta, body, "limits.cpu", "cpu");
        setOrRemove(delta, body, "limits.memory", "memory");
        setOrRemove(delta, body, "limits.memory.swap", "swap");
        setOrRemove(delta, body, "limits.memory.enforce", "memoryEnforce");
        setOrRemove(delta, body, "limits.cpu.priority", "cpuPriority");
        setOrRemove(delta, body, "limits.processes", "processes");
        setOrRemove(delta, body, "security.privileged", "privileged");
        setOrRemove(delta, body, "security.nesting", "nesting");
        setOrRemove(delta, body, "security.idmap.isolated", "idmapIsolated");
        setOrRemove(delta, body, "security.syscalls.allow", "syscallsAllow");
        setOrRemove(delta, body, "security.syscalls.deny", "syscallsDeny");
        setOrRemove(delta, body, "boot.autostart", "autostart");
        setOrRemove(delta, body, "boot.autostart.delay", "autostartDelay");
        setOrRemove(delta, body, "boot.autostart.priority", "autostartPriority");
        setOrRemove(delta, body, "boot.stop.priority", "stopPriority");
        setOrRemove(delta, body, "boot.host_shutdown_timeout", "hostShutdownTimeout");
        setOrRemove(delta, body, "cloud-init.user-data", "cloudInitUserData");
        setOrRemove(delta, body, "cloud-init.network-config", "cloudInitNetworkConfig");
        setOrRemove(delta, body, "cloud-init.vendor-data", "cloudInitVendorData");
        setOrRemove(delta, body, "raw.lxc", "rawLxc");
        setOrRemove(delta, body, "raw.idmap", "rawIdmap");
        setOrRemove(delta, body, "raw.apparmor", "rawApparmor");
        setOrRemove(delta, body, "raw.seccomp", "rawSeccomp");

        if (body.get("cpuQuota") != null && !body.get("cpuQuota").toString().isBlank()) {
            delta.put("limits.cpu.allowance", numericOr(body.get("cpuQuota")) + "%");
        }

        if (body.containsKey("environment")) {
            Set<String> keep = new LinkedHashSet<>();
            Object env = body.get("environment");
            if (env instanceof Map) {
                @SuppressWarnings("unchecked")
                Map<String, Object> envMap = (Map<String, Object>) env;
                envMap.forEach((k, v) -> {
                    delta.put("environment." + k, String.valueOf(v));
                    keep.add("environment." + k);
                });
            } else if (env instanceof List) {
                @SuppressWarnings("unchecked")
                List<Object> envList = (List<Object>) env;
                for (Object item : envList) {
                    if (item instanceof Map) {
                        Map<?, ?> kv = (Map<?, ?>) item;
                        Object key = kv.get("key");
                        if (key != null && !key.toString().isBlank()) {
                            String k = "environment." + key.toString();
                            Object value = kv.containsKey("value") ? kv.get("value") : "";
                            delta.put(k, String.valueOf(value));
                            keep.add(k);
                        }
                    }
                }
            }
            JsonNode existing = current.path("config");
            if (existing.isObject()) {
                existing.fields().forEachRemaining(e -> {
                    if (e.getKey().startsWith("environment.") && !keep.contains(e.getKey())) {
                        delta.put(e.getKey(), "");
                    }
                });
            }
        }

        return delta;
    }

    /** Merges root/eth0 device updates into the instance's current devices. */
    private Map<String, Object> mergeDeviceUpdates(JsonNode current, Map<String, Object> body) {
        Map<String, Object> devices = new LinkedHashMap<>();
        JsonNode existing = current.path("devices");
        if (existing.isObject()) {
            existing.fields().forEachRemaining(e -> {
                Map<String, String> dev = new LinkedHashMap<>();
                e.getValue().fields().forEachRemaining(f -> dev.put(f.getKey(), f.getValue().asText("")));
                devices.put(e.getKey(), dev);
            });
        }

        boolean rootRequested = hasValue(body.get("pool")) || hasValue(body.get("disk"));
        if (rootRequested || devices.containsKey("root")) {
            Map<String, String> root = devices.containsKey("root")
                ? (Map<String, String>) devices.get("root") : new LinkedHashMap<>();
            if (hasValue(body.get("pool"))) {
                root.put("pool", body.get("pool").toString());
            }
            if (body.containsKey("disk")) {
                if (hasValue(body.get("disk"))) {
                    root.put("size", numericOr(body.get("disk")) + "GiB");
                } else {
                    root.remove("size");
                }
            }
            devices.put("root", root);
        }

        boolean nicRequested = hasValue(body.get("network"));
        if (nicRequested || devices.containsKey("eth0")) {
            Map<String, String> eth0 = devices.containsKey("eth0")
                ? (Map<String, String>) devices.get("eth0") : new LinkedHashMap<>();
            if (hasValue(body.get("network"))) {
                eth0.put("network", body.get("network").toString());
            }
            setDeviceOrRemove(eth0, body.get("ip"), "ipv4.address");
            setDeviceOrRemove(eth0, body.get("ipv6"), "ipv6.address");
            setDeviceOrRemove(eth0, body.get("mac"), "hwaddr");
            devices.put("eth0", eth0);
        }

        return devices;
    }

    private void setOrRemove(Map<String, Object> config, Map<String, Object> body, String key, String bodyKey) {
        if (!body.containsKey(bodyKey)) {
            return;
        }
        if (hasValue(body.get(bodyKey))) {
            config.put(key, body.get(bodyKey).toString());
        } else {
            config.remove(key);
        }
    }

    private void setDeviceOrRemove(Map<String, String> dev, Object value, String key) {
        if (value != null) {
            if (hasValue(value)) {
                dev.put(key, value.toString());
            } else {
                dev.remove(key);
            }
        }
    }

    private boolean hasValue(Object o) {
        return o != null && !o.toString().isBlank();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }

    @ExceptionHandler(IllegalStateException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> handleConflict(IllegalStateException ex) {
        return Map.of("detail", ex.getMessage());
    }

    @PostMapping("/{name}/start")
    public Map<String, Object> start(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"start\"}");
        telemetry.task("instance.start", "success", 100, name, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance started: " + name, name);
        telemetry.audit("openvcp", "start", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Start " + name);
        return Map.of("message", "Instance started");
    }

    @PostMapping("/{name}/stop")
    public Map<String, Object> stop(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"stop\"}");
        telemetry.task("instance.stop", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance stopped: " + name, name);
        telemetry.audit("openvcp", "stop", name, "success");
        return Map.of("message", "Instance stopped");
    }

    @PostMapping("/{name}/restart")
    public Map<String, Object> restart(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\"}");
        telemetry.task("instance.restart", "success", 100, name, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance restarted: " + name, name);
        telemetry.audit("openvcp", "restart", name, "success");
        return Map.of("message", "Instance restarted");
    }

    @PostMapping("/{name}/reset")
    public Map<String, Object> reset(@PathVariable("name") String name) throws Exception {
        incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"restart\",\"force\":true}");
        telemetry.task("instance.reset", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance reset: " + name, name);
        telemetry.audit("openvcp", "reset", name, "success");
        return Map.of("message", "Instance reset");
    }

    @PostMapping("/{name}/delete")
    public Map<String, Object> delete(@PathVariable("name") String name) throws Exception {
        try {
            incus.put("/1.0/instances/" + name + "/state", "{\"action\":\"stop\",\"force\":true}");
        } catch (Exception ignored) {
            // instance already stopped
        }
        waitUntilStopped(name);
        incus.delete("/1.0/instances/" + name + "?force=1");
        telemetry.task("instance.delete", "success", 100, name, "instance");
        telemetry.event("instance", "warning", "openvcp-manager", "Instance deleted: " + name, name);
        telemetry.audit("openvcp", "delete", name, "success");
        telemetry.log("INFO", "openvcp-manager", "Delete " + name);
        return Map.of("message", "Instance deleted");
    }

    @PostMapping("/{name}/clone")
    public Map<String, Object> clone(@PathVariable("name") String name,
                                     @RequestBody Map<String, String> body) throws Exception {
        String newName = body.get("new_name");
        String snapshot = body.get("snapshot");
        String source = snapshot != null && !snapshot.isBlank()
            ? String.format("{\"type\":\"snapshot\",\"source\":\"%s/%s\"}", name, snapshot)
            : String.format("{\"type\":\"copy\",\"source\":\"%s\"}", name);
        String payload = String.format("{\"name\":\"%s\",\"source\":%s}", newName, source);
        incus.post("/1.0/instances", payload);
        telemetry.task("instance.clone", "running", 0, newName, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Clone started: " + name + " -> " + newName, newName);
        telemetry.audit("openvcp", "clone", newName, "success");
        return Map.of("message", "Clone started");
    }

    @PostMapping("/{name}/rename")
    public Map<String, Object> rename(@PathVariable("name") String name,
                                      @RequestBody Map<String, String> body) throws Exception {
        String newName = body.get("new_name");
        incus.post("/1.0/instances/" + name, "{\"name\":\"" + newName + "\"}");
        telemetry.task("instance.rename", "success", 100, newName, "instance");
        telemetry.event("instance", "info", "openvcp-manager", "Instance renamed: " + name + " -> " + newName, newName);
        telemetry.audit("openvcp", "rename", newName, "success");
        return Map.of("message", "Instance renamed");
    }

    @GetMapping("/{name}/state")
    public Map<String, Object> state(@PathVariable("name") String name) throws Exception {
        JsonNode state = incus.metadata("/1.0/instances/" + name + "/state");
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("status", state.path("status").asText(""));
        item.put("pid", state.path("pid").asLong(0));
        item.put("processes", state.path("processes").asLong(0));
        item.put("startedAt", state.path("started_at").asText(""));
        item.put("cpu", state.path("cpu"));
        item.put("memory", state.path("memory"));
        item.put("network", state.path("network"));
        return item;
    }

    private void waitUntilStopped(String name) throws Exception {
        for (int i = 0; i < 30; i++) {
            try {
                JsonNode inst = incus.metadata("/1.0/instances/" + name);
                if ("stopped".equalsIgnoreCase(inst.path("status").asText(""))) {
                    return;
                }
            } catch (Exception ignored) {
                // instance may already be gone; deletion will confirm
            }
            Thread.sleep(1000);
        }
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
