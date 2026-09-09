package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.HostEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface HostRepository extends JpaRepository<HostEntity, UUID> {

    Optional<HostEntity> findByName(String name);
}