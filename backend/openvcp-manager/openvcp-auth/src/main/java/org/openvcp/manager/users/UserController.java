package org.openvcp.manager.users;

import org.openvcp.manager.database.entity.RoleEntity;
import org.openvcp.manager.database.entity.UserEntity;
import org.openvcp.manager.database.repository.RoleRepository;
import org.openvcp.manager.database.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
    private final PasswordEncoder passwordEncoder;

    public UserController(UserRepository userRepository, RoleRepository roleRepository,
                          PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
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
        user.setPasswordHash(passwordEncoder.encode(password != null ? password : "changeme"));
        user.setEnabled(body.get("enabled") == null || Boolean.parseBoolean(body.get("enabled").toString()));

        Set<RoleEntity> roles = new HashSet<>();
        Object rolesObj = body.get("roles");
        if (rolesObj instanceof List<?> list) {
            for (Object r : list) {
                roleRepository.findByName(r.toString()).ifPresent(roles::add);
            }
        }
        user.setRoles(roles);

        userRepository.save(user);
        return Map.of("message", "User created");
    }

    private UserSummaryDto toDto(UserEntity user) {
        List<String> roles = user.getRoles().stream()
            .map(RoleEntity::getName)
            .collect(Collectors.toList());
        return new UserSummaryDto(
            user.getId().toString(),
            user.getUsername(),
            user.getEmail(),
            user.getDisplayName(),
            user.isEnabled(),
            roles
        );
    }
}
