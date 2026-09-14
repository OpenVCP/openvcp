package org.openvcp.manager.inventory.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.openvcp.manager.database.entity.IntegrationEntity;
import org.openvcp.manager.database.repository.IntegrationRepository;
import org.openvcp.manager.inventory.service.PbsClient;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Integrations with external systems - specifically Proxmox Backup Server (PBS).
 *
 * <p>PBS is used as an <em>external</em> backup tool alongside the OpenVCP
 * backup appliance. The controller stores connection metadata (server, user,
 * datastore, fingerprint) plus the API token and its secret, and validates the
 * connection live by talking to the PBS REST API. The secret is never returned
 * to the client.</p>
 */
@RestController
@RequestMapping("/api/v1/integrations")
public class IntegrationController {

    private final IntegrationRepository repository;
    private final PbsClient pbs;
    private final ObjectMapper mapper = new ObjectMapper();

    public IntegrationController(IntegrationRepository repository, PbsClient pbs) {
        this.repository = repository;
        this.pbs = pbs;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(this::toDto).toList();
        return Map.of("data", result);
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable("id") UUID id) {
        return repository.findById(id).map(this::toDto)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        IntegrationEntity entity = new IntegrationEntity();
        entity.setName(body.get("name"));
        entity.setType("pbs"); // PBS only
        entity.setEndpoint(body.get("endpoint")); // PBS API endpoint
        entity.setStatus("disconnected");
        entity.setPbsServer(body.get("pbsServer"));
        entity.setPbsUser(body.get("pbsUser"));
        entity.setPbsDatastore(body.get("pbsDatastore"));
        entity.setPbsFingerprint(body.get("pbsFingerprint"));
        entity.setPbsApiToken(body.get("pbsApiToken"));
        entity.setPbsSecret(body.get("pbsSecret"));
        repository.save(entity);
        testAndPersist(entity);
        return Map.of("message", "PBS integration added", "id", entity.getId().toString());
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, String> body) {
        IntegrationEntity entity = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
        if (body.get("name") != null) entity.setName(body.get("name"));
        if (body.get("endpoint") != null) entity.setEndpoint(body.get("endpoint"));
        if (body.get("pbsServer") != null) entity.setPbsServer(body.get("pbsServer"));
        if (body.get("pbsUser") != null) entity.setPbsUser(body.get("pbsUser"));
        if (body.get("pbsDatastore") != null) entity.setPbsDatastore(body.get("pbsDatastore"));
        if (body.get("pbsFingerprint") != null) entity.setPbsFingerprint(body.get("pbsFingerprint"));
        // Blank secret means "keep the stored one".
        // Blank token means "keep the stored one" (mirrors the secret behaviour).
        if (body.get("pbsApiToken") != null && !body.get("pbsApiToken").isBlank()) entity.setPbsApiToken(body.get("pbsApiToken"));
        if (body.get("pbsSecret") != null && !body.get("pbsSecret").isBlank()) {
            entity.setPbsSecret(body.get("pbsSecret"));
        }
        if (body.get("status") != null) entity.setStatus(body.get("status"));
        repository.save(entity);
        testAndPersist(entity);
        return Map.of("message", "PBS integration updated");
    }

    /** Live connectivity check against the PBS REST API. */
    @PostMapping("/{id}/test")
    @Transactional
    public Map<String, Object> test(@PathVariable("id") UUID id) {
        IntegrationEntity entity = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
        return testAndPersist(entity);
    }

    /** Lists the datastores on the PBS server plus usage for the configured one. */
    @GetMapping("/{id}/datastores")
    public Map<String, Object> datastores(@PathVariable("id") UUID id) {
        IntegrationEntity entity = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration not found"));
        try {
            JsonNode stores = pbs.datastores(entity.getEndpoint(), entity.getPbsApiToken(),
                entity.getPbsSecret(), entity.getPbsDatastore());
            return Map.of("data", stores);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Failed to query PBS datastores: " + ex.getMessage());
        }
    }

    private Map<String, Object> testAndPersist(IntegrationEntity entity) {
        Map<String, Object> detail = new LinkedHashMap<>();
        boolean ok = false;
        try {
            if (entity.getEndpoint() == null || entity.getEndpoint().isBlank()) {
                detail.put("error", "Endpoint is required");
            } else if (entity.getPbsApiToken() == null || entity.getPbsApiToken().isBlank()) {
                detail.put("error", "API token is required");
            } else {
                String version = pbs.version(entity.getEndpoint(), entity.getPbsApiToken(), entity.getPbsSecret());
                JsonNode stores = pbs.datastores(entity.getEndpoint(), entity.getPbsApiToken(),
                    entity.getPbsSecret(), entity.getPbsDatastore());
                detail.put("version", version);
                detail.put("datastores", stores);
                String configured = entity.getPbsDatastore();
                String found = configured;
                boolean foundMatch = false;
                for (JsonNode s : stores) {
                    if (s.path("store").asText("").equals(configured)) {
                        foundMatch = true;
                    }
                }
                if (!foundMatch && stores.size() > 0) {
                    found = stores.get(0).path("store").asText("");
                }
                detail.put("datastore", found);
                detail.put("datastoreMatchesConfig", foundMatch);
                ok = true;
            }
        } catch (Exception ex) {
            detail.put("error", ex.getMessage());
        }
        entity.setStatus(ok ? "connected" : "error");
        entity.setLastTestedAt(OffsetDateTime.now());
        repository.save(entity);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", entity.getStatus());
        result.put("detail", detail);
        return result;
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
    }

    private Map<String, Object> toDto(IntegrationEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId().toString());
        m.put("name", e.getName());
        m.put("type", e.getType());
        m.put("endpoint", e.getEndpoint());
        m.put("status", e.getStatus());
        m.put("pbsServer", e.getPbsServer());
        m.put("pbsUser", e.getPbsUser());
        m.put("pbsDatastore", e.getPbsDatastore());
        m.put("pbsFingerprint", e.getPbsFingerprint());
        m.put("pbsSecretSet", e.getPbsSecret() != null && !e.getPbsSecret().isBlank());
        m.put("lastTestedAt", e.getLastTestedAt() != null ? e.getLastTestedAt().toString() : "");
        return m;
    }
}