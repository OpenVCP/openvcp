package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.TenantEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TenantRepository extends JpaRepository<TenantEntity, UUID> {
    Optional<TenantEntity> findByName(String name);
    Optional<TenantEntity> findByExternalId(String externalId);
    List<TenantEntity> findByVdcId(UUID vdcId);
}