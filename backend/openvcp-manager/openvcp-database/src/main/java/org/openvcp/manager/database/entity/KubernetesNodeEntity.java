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
 * A Kubernetes node: maps 1:1 to a real Incus instance running K3s. The
 * instance name follows the platform naming (k8s-&lt;cluster&gt;-&lt;role&gt;NN) and is
 * reconciled against both Incus state and the Kubernetes API.
 */
@Entity
@Table(name = "kubernetes_node")
@Getter
@Setter
@NoArgsConstructor
public class KubernetesNodeEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(name = "cluster_id", nullable = false)
    private UUID clusterId;

    @Column(name = "pool_id")
    private UUID poolId;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(name = "incus_instance_name", nullable = false, length = 128)
    private String incusInstanceName;

    @Column(nullable = false, length = 32)
    private String role = "worker"; // control-plane | worker

    @Column(nullable = false, length = 32)
    private String status = "pending"; // pending | provisioning | ready | notready | stopped | deleting | error

    @Column(name = "server_address", length = 255)
    private String serverAddress;

    @Column(name = "is_server", nullable = false)
    private boolean server;

    @Column(length = 1000)
    private String error;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}