package org.openvcp.manager.users;

import org.openvcp.manager.database.entity.RoleEntity;
import org.openvcp.manager.database.entity.UserEntity;
import org.openvcp.manager.database.repository.UserRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Real user directory backed by PostgreSQL. Returns exactly what exists
 * in the users/roles tables — no hardcoded or simulated accounts.
 */
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<UserSummaryDto> listUsers() {
        return userRepository.findAll().stream()
            .map(this::toDto)
            .collect(Collectors.toList());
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
