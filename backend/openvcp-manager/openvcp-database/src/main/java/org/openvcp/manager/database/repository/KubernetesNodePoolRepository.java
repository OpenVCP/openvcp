package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.KubernetesNodePoolEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface KubernetesNodePoolRepository extends JpaRepository<KubernetesNodePoolEntity, UUID> {

    List<KubernetesNodePoolEntity> findByClusterId(UUID clusterId);
}