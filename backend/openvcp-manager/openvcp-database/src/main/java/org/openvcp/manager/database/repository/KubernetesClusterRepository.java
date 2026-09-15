package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.KubernetesClusterEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface KubernetesClusterRepository extends JpaRepository<KubernetesClusterEntity, UUID> {

    Optional<KubernetesClusterEntity> findByName(String name);

    List<KubernetesClusterEntity> findByStatus(String status);
}