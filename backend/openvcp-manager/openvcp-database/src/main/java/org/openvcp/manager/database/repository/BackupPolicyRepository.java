package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.BackupPolicyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BackupPolicyRepository extends JpaRepository<BackupPolicyEntity, UUID> {

    Optional<BackupPolicyEntity> findByName(String name);

    List<BackupPolicyEntity> findByEnabledTrue();

    List<BackupPolicyEntity> findByEnabledTrueAndStatus(String status);
}