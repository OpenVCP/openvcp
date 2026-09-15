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
 * A Kubernetes cluster as a native OpenVCP Platform Layer. The first
 * distribution is K3s, running on dedicated Incus containers. The cluster is
 * generic (KubernetesCluster is the domain entity; distribution identifies the
 * runtime) and never a parallel infrastructure: it references the existing
 * Infrastructure Cluster, zone, storage pool and network by name, mirroring the
 * string-based relations used across the platform.
 */
@Entity
@Table(name = "kubernetes_cluster")
@Getter
@Setter
@NoArgsConstructor
public class KubernetesClusterEntity {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false, length = 32)
    private String distribution = "K3S";

    @Column(nullable = false, length = 32)
    private String status = "draft"; // draft | provisioning | ready | degraded | stopped | deleting | error

    @Column(length = 64)
    private String version;

    @Column(name = "cluster_name", length = 128)
    private String clusterName;

    @Column(length = 128)
    private String zone;

    @Column(name = "storage_pool", length = 128)
    private String storagePool;

    @Column(length = 128)
    private String network;

    @Column(length = 128)
    private String project = "default";

    @Column(name = "pod_cidr", length = 64)
    private String podCidr = "10.42.0.0/16";

    @Column(name = "service_cidr", length = 64)
    private String serviceCidr = "10.43.0.0/16";

    @Column(name = "api_server_endpoint", length = 255)
    private String apiServerEndpoint;

    @Column(name = "node_count", nullable = false)
    private int nodeCount;

    @Column(length = 1000)
    private String error;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private OffsetDateTime updatedAt;
}