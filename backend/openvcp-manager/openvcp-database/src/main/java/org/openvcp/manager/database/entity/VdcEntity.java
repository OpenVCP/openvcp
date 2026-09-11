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
@Table(name = "vdc")
@Getter
@Setter
@NoArgsConstructor
public class VdcEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(length = 128)
    private String tenant;

    @Column(name = "cpu_cores")
    private int cpuCores;

    @Column(name = "memory_bytes")
    private long memoryBytes;

    @Column(name = "storage_bytes")
    private long storageBytes;

    @Column(name = "cpu_cores_used")
    private int cpuCoresUsed;

    @Column(name = "memory_bytes_used")
    private long memoryBytesUsed;

    @Column(name = "storage_bytes_used")
    private long storageBytesUsed;

    @Column(length = 128)
    private String datacenter;

    @Column(name = "cluster_name", length = 128)
    private String clusterName;

    @Column(name = "project_name", length = 128)
    private String projectName;

    @Column(name = "project_status", length = 32)
    private String projectStatus = "not_provisioned";

    @Column(length = 32)
    private String status = "active";

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
