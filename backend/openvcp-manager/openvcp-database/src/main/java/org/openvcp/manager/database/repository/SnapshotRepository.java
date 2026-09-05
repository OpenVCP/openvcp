package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.SnapshotEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SnapshotRepository extends JpaRepository<SnapshotEntity, UUID> {

    List<SnapshotEntity> findByInstanceId(String instanceId);

    Optional<SnapshotEntity> findByInstanceIdAndIncusSnapshotName(String instanceId, String incusSnapshotName);

    void deleteByInstanceIdAndIncusSnapshotName(String instanceId, String incusSnapshotName);
}
