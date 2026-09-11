package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.UserGroupEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserGroupRepository extends JpaRepository<UserGroupEntity, UUID> {

    Optional<UserGroupEntity> findByName(String name);
}