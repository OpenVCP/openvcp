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
 * A backup policy: what to protect (a single instance or every instance of an
 * Incus project), how often (interval in minutes or a quartz-like cron), how
 * many recovery points to keep, and whether it is enabled. Backups are executed
 * by the native {@code openvcp-backup} engine of the Manager.
 */
@Entity
@Table(name = "backup_policy")
@Getter
@Setter
@NoArgsConstructor
public class BackupPolicyEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(name = "target_type", nullable = false, length = 32)
    private String targetType = "instance";

    @Column(length = 128)
    private String target;

    @Column(nullable = false, length = 128)
    private String project = "default";

    @Column(name = "interval_minutes", nullable = false)
    private int intervalMinutes = 1440;

    @Column(length = 64)
    private String cron;

    @Column(name = "retention_count", nullable = false)
    private int retentionCount = 7;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(nullable = false, length = 32)
    private String status = "idle";

    @Column(name = "last_status", length = 16)
    private String lastStatus;

    @Column(name = "last_error", length = 1000)
    private String lastError;

    @Column(name = "last_run_at")
    private OffsetDateTime lastRunAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private OffsetDateTime updatedAt;
}