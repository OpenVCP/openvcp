package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.ZoneEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ZoneRepository extends JpaRepository<ZoneEntity, UUID> {
}