package org.openvcp.manager.database.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "snapshot")
@Getter
@Setter
@NoArgsConstructor
public class SnapshotEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "instance_id", nullable = false, length = 128)
    private String instanceId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "expires_at")
    private OffsetDateTime expiresAt;

    @Column(length = 32)
    private String status = "active";

    @Column(name = "storage_pool", length = 128)
    private String storagePool;

    @Column(name = "incus_snapshot_name", nullable = false, length = 255)
    private String incusSnapshotName;
}
