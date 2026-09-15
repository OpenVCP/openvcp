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
 * A node pool of a Kubernetes cluster: a named group of control-plane or worker
 * nodes with identical sizing. Nodes are provisioned as Incus containers backed
 * by the platform's resource pools.
 */
@Entity
@Table(name = "kubernetes_node_pool")
@Getter
@Setter
@NoArgsConstructor
public class KubernetesNodePoolEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "cluster_id", nullable = false)
    private UUID clusterId;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(nullable = false, length = 32)
    private String role = "worker"; // control-plane | worker

    @Column(name = "size_desired", nullable = false)
    private int sizeDesired;

    @Column(name = "cpu_cores", nullable = false)
    private int cpuCores;

    @Column(name = "memory_bytes", nullable = false)
    private long memoryBytes;

    @Column(name = "disk_bytes", nullable = false)
    private long diskBytes;

    @Column(name = "image_alias", length = 128)
    private String imageAlias;

    @Column(length = 32)
    private String status = "pending"; // pending | provisioning | ready | degraded | deleting | error

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}