package org.openvcp.manager.inventory.controller;

import org.openvcp.manager.database.entity.RoleEntity;
import org.openvcp.manager.database.repository.RoleRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lists platform roles (role-based access control).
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
}
