package org.openvcp.manager.auth.dto;

import java.util.List;

public record LoginResponse(
    String token,
    UserDto user
) {
    public record UserDto(
        String id,
        String username,
        String email,
        String displayName,
        List<String> roles
    ) {
    }
}
