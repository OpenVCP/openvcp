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

/**
 * A point-in-time archive produced by a backup policy run: an Incus snapshot
 * exported to the openvcp-backup store (a directory on the Manager host).
 * Each recovery point is fully self-contained and can be restored to the
 * original or to a brand new instance (disaster recovery).
 */
@Entity
@Table(name = "recovery_point")
@Getter
@Setter
@NoArgsConstructor
public class RecoveryPointEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "policy_id", nullable = false)
    private UUID policyId;

    @Column(name = "instance_name", nullable = false, length = 128)
    private String instanceName;

    @Column(nullable = false, length = 128)
    private String project = "default";

    @Column(name = "archive_path", length = 1000)
    private String archivePath;

    @Column(name = "archive_size", nullable = false)
    private long archiveSize;

    @Column(nullable = false, length = 16)
    private String status = "running";

    @Column(length = 1000)
    private String error;

    @Column(name = "snapshot_name", length = 128)
    private String snapshotName;

    @Column(name = "image_fingerprint", length = 128)
    private String imageFingerprint;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}