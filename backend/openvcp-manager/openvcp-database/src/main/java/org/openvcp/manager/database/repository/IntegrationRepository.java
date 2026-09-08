package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.IntegrationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface IntegrationRepository extends JpaRepository<IntegrationEntity, UUID> {
}
