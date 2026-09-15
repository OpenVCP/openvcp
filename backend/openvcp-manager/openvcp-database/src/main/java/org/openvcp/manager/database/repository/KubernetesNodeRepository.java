package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.KubernetesNodeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface KubernetesNodeRepository extends JpaRepository<KubernetesNodeEntity, UUID> {

    List<KubernetesNodeEntity> findByClusterId(UUID clusterId);

    List<KubernetesNodeEntity> findByClusterIdAndPoolId(UUID clusterId, UUID poolId);

    Optional<KubernetesNodeEntity> findByIncusInstanceName(String incusInstanceName);
}