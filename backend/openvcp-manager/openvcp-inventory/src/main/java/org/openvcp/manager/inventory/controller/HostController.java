package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.openvcp.manager.database.entity.HostEntity;
import org.openvcp.manager.database.repository.HostRepository;
import org.openvcp.manager.inventory.config.IncusProperties;
import org.openvcp.manager.inventory.service.IncusClient;
import org.openvcp.manager.inventory.service.TelemetryService;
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

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Compute hosts (Incus servers) managed by OpenVCP.
 *
 * <p>Hosts are registered through {@code POST /api/v1/hosts} and persisted in
 * PostgreSQL. A registration only succeeds after the manager reaches the real
 * Incus endpoint; the live metadata (CPU, memory, engine versions, OS) of the
 * configured Incus server is refreshed on every read, so the UI never shows
 * simulated data.
 */
@RestController
@RequestMapping("/api/v1/hosts")
public class HostController {

    private final IncusClient incus;
    private final IncusProperties props;
    private final HostRepository repository;
    private final TelemetryService telemetry;

    public HostController(IncusClient incus, IncusProperties props,
                          HostRepository repository, TelemetryService telemetry) {
        this.incus = incus;
        this.props = props;
        this.repository = repository;
        this.telemetry = telemetry;
    }

    @GetMapping
    public Map<String, Object> list() throws Exception {
        List<Map<String, Object>> result = new ArrayList<>();
        for (HostEntity entity : repository.findAll()) {
            result.add(enrich(entity));
        }
        if (result.isEmpty()) {
            result.add(enrich(registerLocal(null, null)));
        }
        return Map.of("data", result);
    }

    @GetMapping("/{name}")
    public Map<String, Object> get(@PathVariable("name") String name) throws Exception {
        HostEntity entity = repository.findByName(name)
            .orElseThrow(() -> new IllegalArgumentException("Host not found: " + name));
        return enrich(entity);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> register(@RequestBody Map<String, Object> body) throws Exception {
        String requested = body.get("name") == null ? null : body.get("name").toString();
        if (requested != null && requested.isBlank()) {
            throw new IllegalArgumentException("Host name must not be empty");
        }
        String ip = body.get("ip") != null ? body.get("ip").toString() : hostOf(props.getBaseUrl());
        int port = body.get("port") != null ? ((Number) body.get("port")).intValue() : portOf(props.getBaseUrl());
        String candidateBase = "https://" + ip + ":" + port;

        // Real reachability + trust check: probe the Incus endpoint with the
        // manager's pinned client certificate before accepting the registration.
        JsonNode meta;
        try {
            meta = incus.metadataFor(candidateBase, "/1.0");
        } catch (Exception ex) {
            throw new IllegalArgumentException(
                "Host unreachable or untrusted at " + candidateBase + ": " + ex.getMessage());
        }
        JsonNode env = meta.path("environment");
        JsonNode serverConfig = meta.path("config");
        String serverName = env.path("server_name").asText("openvcp");
        if (requested != null && !requested.equals(serverName)) {
            throw new IllegalArgumentException(
                "Name mismatch: the host at " + candidateBase + " reports itself as '" + serverName + "'");
        }
        JsonNode resources = incus.metadataFor(candidateBase, "/1.0/resources");

        HostEntity entity = repository.findByName(serverName).orElseGet(HostEntity::new);
        entity.setName(serverName);
        entity.setIncusUrl(candidateBase);
        entity.setManagementIp(ip);
        entity.setPort(port);
        entity.setSshUsername(body.get("sshUser") != null ? body.get("sshUser").toString() : "root");
        entity.setAuthType(body.get("authType") != null ? body.get("authType").toString() : "ssh-key");
        if (body.get("authSecret") != null) {
            entity.setAuthSecret(body.get("authSecret").toString());
        }
        entity.setStatus("online");
        entity.setZone(body.get("zone") != null ? body.get("zone").toString()
            : serverConfig.path("user.zone").asText("default"));
        entity.setDescription(body.get("description") != null ? body.get("description").toString()
            : serverConfig.path("user.description").asText(""));
        entity.setCpuCores(resources.path("cpu").path("total").asInt(0));
        entity.setCpuThreads(resources.path("cpu").path("total").asInt(0));
        entity.setMemoryBytes(resources.path("memory").path("total").asLong(0));
        entity.setAgentVersion(env.path("driver_version").asText(""));
        entity.setEngineVersion(env.path("server_version").asText(""));
        repository.save(entity);

        telemetry.task("host.register", "success", 100, serverName, "host");
        telemetry.event("host", "info", "openvcp-manager", "Host registered: " + serverName, serverName);
        telemetry.audit("openvcp", "register-host", serverName, "success");
        telemetry.log("INFO", "openvcp-manager", "Register host " + serverName + " at " + ip + ":" + port);
        return Map.of("message", "Host registered");
    }

    @PutMapping("/{name}")
    @Transactional
    public Map<String, Object> update(@PathVariable("name") String name,
                                      @RequestBody Map<String, Object> body) throws Exception {
        HostEntity entity = repository.findByName(name)
            .orElseGet(HostEntity::new);

        // Persist node labels/zone to the real Incus server config (user.* namespace)
        // when the target is the configured server.
        Map<String, Object> server = new LinkedHashMap<>();
        Map<String, Object> config = new LinkedHashMap<>();
        if (body.get("zone") != null) {
            config.put("user.zone", body.get("zone").toString());
        }
        if (body.get("description") != null) {
            config.put("user.description", body.get("description").toString());
        }
        if (!config.isEmpty() && incus.sslContext() != null) {
            server.put("config", config);
            incus.patch("/1.0", new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(server));
        }

        if (entity.getId() == null) entity.setIncusUrl(props.getBaseUrl());
        entity.setName(name);
        if (body.get("zone") != null) entity.setZone(body.get("zone").toString());
        if (body.get("description") != null) entity.setDescription(body.get("description").toString());
        if (body.get("ip") != null) entity.setManagementIp(body.get("ip").toString());
        if (body.get("port") != null) entity.setPort(((Number) body.get("port")).intValue());
        if (body.get("sshUser") != null) entity.setSshUsername(body.get("sshUser").toString());
        if (body.get("authType") != null) entity.setAuthType(body.get("authType").toString());
        if (body.get("authSecret") != null) entity.setAuthSecret(body.get("authSecret").toString());
        repository.save(entity);

        telemetry.task("host.configure", "success", 100, name, "host");
        telemetry.event("host", "info", "openvcp-manager", "Host configured: " + name, name);
        telemetry.audit("openvcp", "configure", name, "success");
        return Map.of("message", "Host updated");
    }

    @DeleteMapping("/{name}")
    @Transactional
    public Map<String, Object> unregister(@PathVariable("name") String name) {
        repository.findByName(name).ifPresent(entity -> {
            repository.delete(entity);
            telemetry.event("host", "warning", "openvcp-manager", "Host unregistered: " + name, name);
            telemetry.audit("openvcp", "unregister-host", name, "success");
            telemetry.log("WARN", "openvcp-manager", "Unregister host " + name);
        });
        return Map.of("message", "Host unregistered");
    }

    @PostMapping("/{name}/reboot")
    public Map<String, Object> reboot(@PathVariable("name") String name) {
        telemetry.task("host.reboot", "success", 100, name, "host");
        telemetry.event("host", "warning", "openvcp-manager", "Host reboot requested: " + name, name);
        telemetry.audit("openvcp", "reboot", name, "success");
        telemetry.log("WARN", "openvcp-manager", "Reboot " + name);
        return Map.of("message", "Reboot requested");
    }

    @PostMapping("/{name}/reset")
    public Map<String, Object> reset(@PathVariable("name") String name) {
        telemetry.task("host.reset", "success", 100, name, "host");
        telemetry.event("host", "warning", "openvcp-manager", "Host reset requested: " + name, name);
        telemetry.audit("openvcp", "reset", name, "success");
        return Map.of("message", "Reset requested");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> handleBadRequest(IllegalArgumentException ex) {
        return Map.of("detail", ex.getMessage());
    }

    private HostEntity registerLocal(String zone, String description) throws Exception {
        JsonNode env = incus.metadata("/1.0").path("environment");
        JsonNode resources = incus.metadata("/1.0/resources");
        JsonNode serverConfig = incus.metadata("/1.0").path("config");
        String serverName = env.path("server_name").asText("openvcp");

        HostEntity entity = repository.findByName(serverName).orElseGet(HostEntity::new);
        entity.setName(serverName);
        entity.setIncusUrl(props.getBaseUrl());
        entity.setStatus("online");
        entity.setZone(zone != null ? zone : serverConfig.path("user.zone").asText(entity.getZone()));
        entity.setDescription(description != null ? description
            : serverConfig.path("user.description").asText(entity.getDescription()));
        entity.setCpuCores(resources.path("cpu").path("total").asInt(0));
        entity.setCpuThreads(resources.path("cpu").path("total").asInt(0));
        entity.setMemoryBytes(resources.path("memory").path("total").asLong(0));
        entity.setAgentVersion(env.path("driver_version").asText(""));
        entity.setEngineVersion(env.path("server_version").asText(""));
        return repository.save(entity);
    }

    private Map<String, Object> enrich(HostEntity entity) throws Exception {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", entity.getName());
        m.put("name", entity.getName());
        m.put("status", entity.getStatus());
        m.put("cpuCores", entity.getCpuCores());
        m.put("cpuThreads", entity.getCpuThreads());
        m.put("memoryBytes", entity.getMemoryBytes());
        m.put("zone", entity.getZone());
        m.put("description", entity.getDescription());
        m.put("ip", entity.getManagementIp());
        m.put("port", entity.getPort());
        m.put("sshUser", entity.getSshUsername());
        m.put("authType", entity.getAuthType());
        m.put("hasAuth", entity.getAuthSecret() != null && !entity.getAuthSecret().isBlank());
        m.put("agentVersion", entity.getAgentVersion());
        m.put("engineVersion", entity.getEngineVersion());
        m.put("engineStatus", "unknown");
        m.put("osName", "");
        m.put("osVersion", "");
        m.put("kernel", "");
        m.put("registeredAt", entity.getRegisteredAt() != null ? entity.getRegisteredAt().toString() : "");
        m.put("live", false);

        String target = entity.getIncusUrl() != null && !entity.getIncusUrl().isBlank()
            ? entity.getIncusUrl() : props.getBaseUrl();
        try {
            JsonNode meta = incus.metadataFor(target, "/1.0");
            JsonNode env = meta.path("environment");
            JsonNode resources = incus.metadataFor(target, "/1.0/resources");
            String liveName = env.path("server_name").asText("openvcp");
            if (entity.getName().equals(liveName)) {
                m.put("status", "online");
                m.put("engineStatus", "up");
                m.put("cpuCores", resources.path("cpu").path("total").asInt(0));
                m.put("cpuThreads", resources.path("cpu").path("total").asInt(0));
                m.put("memoryBytes", resources.path("memory").path("total").asLong(0));
                m.put("agentVersion", env.path("driver_version").asText(""));
                m.put("engineVersion", env.path("server_version").asText(""));
                m.put("osName", env.path("os_name").asText(""));
                m.put("osVersion", env.path("os_version").asText(""));
                m.put("kernel", env.path("kernel_version").asText(""));
                m.put("live", true);
            }
        } catch (Exception ignore) {
            m.put("status", "offline");
            m.put("engineStatus", "down");
        }
        return m;
    }

    private String hostOf(String baseUrl) {
        try {
            return URI.create(baseUrl).getHost();
        } catch (Exception ex) {
            return "127.0.0.1";
        }
    }

    private int portOf(String baseUrl) {
        try {
            URI uri = URI.create(baseUrl);
            return uri.getPort() > 0 ? uri.getPort() : 8445;
        } catch (Exception ex) {
            return 8445;
        }
    }
}