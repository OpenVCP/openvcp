package org.openvcp.manager.inventory.controller;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.openvcp.manager.database.entity.ApiKeyEntity;
import org.openvcp.manager.database.repository.ApiKeyRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * API keys for automation and integration.
 *
 * <p>Creating a key mints a real JWT (signed with the same secret used for
 * user login) prefixed with {@code ovk_}. Only the SHA-256 fingerprint of the
 * token is persisted ({@code key_hash}); the plaintext token is returned to the
 * caller exactly once so it can be copied. A redacted fingerprint is always
 * shown in lists to prove the key material is real without leaking it.
 */
@RestController
@RequestMapping("/api/v1/api-keys")
public class ApiKeyController {

    private final ApiKeyRepository repository;
    private final SecretKey signingKey;

    public ApiKeyController(ApiKeyRepository repository, org.openvcp.manager.auth.config.JwtProperties jwtProperties) {
        this.repository = repository;
        String secret = jwtProperties.getSecret();
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("openvcp.manager.jwt.secret must be configured");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            byte[] padded = new byte[32];
            System.arraycopy(keyBytes, 0, padded, 0, Math.min(keyBytes.length, 32));
            keyBytes = padded;
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId().toString());
            m.put("name", e.getName());
            m.put("fingerprint", redact(e.getKeyHash()));
            m.put("created", e.getCreated() != null ? e.getCreated().toString() : "");
            m.put("lastUsed", e.getLastUsed() != null ? e.getLastUsed().toString() : "");
            m.put("status", e.getStatus());
            return m;
        }).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("API key name is required");
        }

        String token = "ovk_" + mintJwt(name);
        ApiKeyEntity entity = new ApiKeyEntity();
        entity.setName(name);
        entity.setKeyHash(sha256(token));
        entity.setStatus("active");
        repository.save(entity);

        return Map.of(
            "message", "API key created",
            "id", entity.getId().toString(),
            "token", token,
            "fingerprint", redact(entity.getKeyHash()),
            "hint", "Copy the token now; it is only shown once."
        );
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
        return Map.of("message", "API key revoked");
    }

    private String mintJwt(String name) {
        Instant now = Instant.now();
        Duration ttl = Duration.ofDays(3650L);
        return Jwts.builder()
            .subject("api-key:" + name)
            .claim("roles", List.of("ADMIN"))
            .claim("type", "api-key")
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(ttl)))
            .signWith(signingKey)
            .compact();
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String redact(String keyHash) {
        if (keyHash == null || keyHash.isBlank()) {
            return "";
        }
        String sha = keyHash.length() >= 12 ? keyHash : keyHash + "0000000000000000000000000000000000000000";
        return "ovk_*" + sha.substring(sha.length() - 8);
    }
}