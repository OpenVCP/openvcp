package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.ClusterEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ClusterRepository extends JpaRepository<ClusterEntity, UUID> {
}