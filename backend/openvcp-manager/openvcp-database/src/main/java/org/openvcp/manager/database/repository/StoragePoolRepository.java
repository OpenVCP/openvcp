package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.StoragePoolEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StoragePoolRepository extends JpaRepository<StoragePoolEntity, UUID> {

    Optional<StoragePoolEntity> findByName(String name);
}