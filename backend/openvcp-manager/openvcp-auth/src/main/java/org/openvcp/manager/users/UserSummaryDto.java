package org.openvcp.manager.users;

import java.util.List;

public record UserSummaryDto(
    String id,
    String username,
    String email,
    String displayName,
    boolean enabled,
    List<String> roles,
    List<String> groups
) {
}