package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.RoleEntity;
import org.openvcp.manager.database.repository.RoleRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Lists and manages platform roles (role-based access control).
 */
@RestController
@RequestMapping("/api/v1/roles")
public class RoleController {

    private final RoleRepository repository;

    public RoleController(RoleRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> result = repository.findAll().stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId().toString());
            m.put("name", e.getName());
            m.put("description", e.getDescription());
            m.put("permissions", e.getPermissions());
            m.put("builtin", e.isBuiltin());
            return m;
        }).toList();
        return Map.of("data", result);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) {
        RoleEntity entity = new RoleEntity();
        entity.setName((String) body.get("name"));
        entity.setDescription((String) body.get("description"));
        entity.setPermissions(body.get("permissions") != null ? ((Number) body.get("permissions")).intValue() : 0);
        entity.setBuiltin(body.get("builtin") != null && Boolean.parseBoolean(body.get("builtin").toString()));
        repository.save(entity);
        return Map.of("message", "Role created");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        repository.deleteById(id);
        return Map.of("message", "Role deleted");
    }
}
