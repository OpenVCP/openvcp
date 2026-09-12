package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.RecoveryPointEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RecoveryPointRepository extends JpaRepository<RecoveryPointEntity, UUID> {

    List<RecoveryPointEntity> findByPolicyIdOrderByCreatedAtDesc(UUID policyId);

    Optional<RecoveryPointEntity> findByPolicyIdAndInstanceName(UUID policyId, String instanceName);

    List<RecoveryPointEntity> findByInstanceNameAndProjectOrderByCreatedAtDesc(String instanceName, String project);

    long countByStatus(String status);
}