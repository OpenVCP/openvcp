package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.DatacenterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DatacenterRepository extends JpaRepository<DatacenterEntity, UUID> {
    List<DatacenterEntity> findByName(String name);
    boolean existsByName(String name);
}