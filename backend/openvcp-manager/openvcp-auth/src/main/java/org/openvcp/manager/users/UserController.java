package org.openvcp.manager.users;

import org.openvcp.manager.database.entity.RoleEntity;
import org.openvcp.manager.database.entity.UserEntity;
import org.openvcp.manager.database.entity.UserGroupEntity;
import org.openvcp.manager.database.repository.RoleRepository;
import org.openvcp.manager.database.repository.UserGroupRepository;
import org.openvcp.manager.database.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Real user directory backed by PostgreSQL. Returns exactly what exists
 * in the users/roles tables — no hardcoded or simulated accounts.
 */
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserGroupRepository userGroupRepository;
    private final PasswordEncoder passwordEncoder;

    public UserController(UserRepository userRepository, RoleRepository roleRepository,
                          UserGroupRepository userGroupRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userGroupRepository = userGroupRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public List<UserSummaryDto> listUsers() {
        return userRepository.findAll().stream()
            .map(this::toDto)
            .collect(Collectors.toList());
    }

    @PostMapping
    @Transactional
    public Map<String, Object> create(@RequestBody Map<String, Object> body) {
        UserEntity user = new UserEntity();
        user.setUsername((String) body.get("username"));
        user.setEmail((String) body.get("email"));
        user.setDisplayName((String) body.get("displayName"));
        String password = (String) body.get("password");
        if (password == null || password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is required to create a user");
        }
        if (userRepository.findByUsername(user.getUsername()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setEnabled(body.get("enabled") == null || Boolean.parseBoolean(body.get("enabled").toString()));

        Set<RoleEntity> roles = new HashSet<>();
        Object rolesObj = body.get("roles");
        if (rolesObj instanceof List<?> list) {
            for (Object r : list) {
                roleRepository.findByName(r.toString()).ifPresent(roles::add);
            }
        }
        user.setRoles(roles);

        Set<UUID> groupIds = parseUuids(body.get("groups"));
        user.setGroups(resolveGroups(groupIds));

        userRepository.save(user);
        return Map.of("message", "User created", "id", user.getId().toString());
    }

    @GetMapping("/roles")
    public List<Map<String, Object>> listRoles() {
        return roleRepository.findAll().stream().map(r -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("name", r.getName());
            m.put("description", r.getDescription());
            return m;
        }).toList();
    }

    @GetMapping("/groups")
    public List<Map<String, Object>> listGroups() {
        return userGroupRepository.findAll().stream().map(g -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", g.getId().toString());
            m.put("name", g.getName());
            m.put("description", g.getDescription());
            m.put("memberCount", g.getMembers().size());
            return m;
        }).toList();
    }

    @PostMapping("/groups")
    @Transactional
    public Map<String, Object> createGroup(@RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Group name is required");
        }
        if (userGroupRepository.findByName(name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group already exists");
        }
        UserGroupEntity group = new UserGroupEntity();
        group.setName(name);
        group.setDescription((String) body.get("description"));
        userGroupRepository.save(group);
        return Map.of("message", "Group created", "id", group.getId().toString());
    }

    @DeleteMapping("/groups/{id}")
    @Transactional
    public Map<String, Object> deleteGroup(@PathVariable("id") UUID id) {
        if (!userGroupRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found");
        }
        userGroupRepository.deleteById(id);
        return Map.of("message", "Group deleted");
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        UserEntity user = userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (body.containsKey("email") && body.get("email") != null) {
            user.setEmail((String) body.get("email"));
        }
        if (body.containsKey("displayName")) {
            user.setDisplayName((String) body.get("displayName"));
        }
        if (body.containsKey("enabled")) {
            user.setEnabled(Boolean.parseBoolean(body.get("enabled").toString()));
        }
        if (body.containsKey("password") && body.get("password") != null && !body.get("password").toString().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(body.get("password").toString()));
        }
        if (body.containsKey("roles") && body.get("roles") instanceof List<?> list) {
            Set<RoleEntity> roles = new HashSet<>();
            for (Object r : list) {
                roleRepository.findByName(r.toString()).ifPresent(roles::add);
            }
            user.setRoles(roles);
        }
        if (body.containsKey("groups")) {
            user.setGroups(resolveGroups(parseUuids(body.get("groups"))));
        }

        userRepository.save(user);
        return Map.of("message", "User updated");
    }

    @PatchMapping("/{id}/enabled")
    @Transactional
    public Map<String, Object> setEnabled(@PathVariable("id") UUID id, @RequestBody Map<String, Object> body) {
        UserEntity user = userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!body.containsKey("enabled")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "enabled is required");
        }
        user.setEnabled(Boolean.parseBoolean(body.get("enabled").toString()));
        userRepository.save(user);
        return Map.of("message", user.isEnabled() ? "User enabled" : "User disabled");
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(@PathVariable("id") UUID id) {
        UserEntity user = userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        userRepository.delete(user);
        return Map.of("message", "User deleted");
    }

    private Set<UserGroupEntity> resolveGroups(Set<UUID> groupIds) {
        if (groupIds == null || groupIds.isEmpty()) {
            return Set.of();
        }
        Set<UserGroupEntity> groups = new HashSet<>();
        for (UUID groupId : groupIds) {
            userGroupRepository.findById(groupId).ifPresent(groups::add);
        }
        return groups;
    }

    private Set<UUID> parseUuids(Object value) {
        if (!(value instanceof List<?> list)) {
            return Set.of();
        }
        Set<UUID> result = new HashSet<>();
        for (Object o : list) {
            try {
                result.add(UUID.fromString(o.toString()));
            } catch (IllegalArgumentException ignored) {
                // skip malformed ids
            }
        }
        return result;
    }

    private UserSummaryDto toDto(UserEntity user) {
        List<String> roles = user.getRoles().stream()
            .map(RoleEntity::getName)
            .collect(Collectors.toList());
        List<String> groups = user.getGroups().stream()
            .map(UserGroupEntity::getName)
            .collect(Collectors.toList());
        return new UserSummaryDto(
            user.getId().toString(),
            user.getUsername(),
            user.getEmail(),
            user.getDisplayName(),
            user.isEnabled(),
            roles,
            groups
        );
    }
}