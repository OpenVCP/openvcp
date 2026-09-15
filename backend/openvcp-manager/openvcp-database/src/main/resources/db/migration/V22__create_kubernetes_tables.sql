-- openvcp-kubernetes: native Kubernetes (K3s) Platform Layer.
-- Clusters run on real Incus containers under the platform's resource pools,
-- referencing the existing Infrastructure Cluster / zone / storage / network by
-- name (string relations, matching the rest of the platform).

CREATE TABLE IF NOT EXISTS kubernetes_cluster (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name               VARCHAR(128) NOT NULL UNIQUE,
    description        VARCHAR(500),
    distribution       VARCHAR(32)  NOT NULL DEFAULT 'K3S',
    status             VARCHAR(32)  NOT NULL DEFAULT 'draft',  -- draft | provisioning | ready | degraded | stopped | deleting | error
    version            VARCHAR(64),
    cluster_name       VARCHAR(128),                            -- Infrastructure Cluster (by name)
    zone               VARCHAR(128),
    storage_pool       VARCHAR(128),
    network            VARCHAR(128),
    project            VARCHAR(128) NOT NULL DEFAULT 'default',
    pod_cidr           VARCHAR(64)  NOT NULL DEFAULT '10.42.0.0/16',
    service_cidr       VARCHAR(64)  NOT NULL DEFAULT '10.43.0.0/16',
    api_server_endpoint VARCHAR(255),
    node_count         INTEGER NOT NULL DEFAULT 0,
    error              VARCHAR(1000),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kubernetes_node_pool (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id   UUID NOT NULL REFERENCES kubernetes_cluster(id) ON DELETE CASCADE,
    name         VARCHAR(128) NOT NULL,
    role         VARCHAR(32)  NOT NULL DEFAULT 'worker',        -- control-plane | worker
    size_desired INTEGER NOT NULL DEFAULT 1,
    cpu_cores    INTEGER NOT NULL DEFAULT 2,
    memory_bytes BIGINT NOT NULL DEFAULT 4294967296,
    disk_bytes   BIGINT NOT NULL DEFAULT 21474836480,
    image_alias  VARCHAR(128),
    status       VARCHAR(32) NOT NULL DEFAULT 'pending',        -- pending | provisioning | ready | degraded | deleting | error
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (cluster_id, name)
);

CREATE TABLE IF NOT EXISTS kubernetes_node (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id         UUID NOT NULL REFERENCES kubernetes_cluster(id) ON DELETE CASCADE,
    pool_id            UUID REFERENCES kubernetes_node_pool(id) ON DELETE SET NULL,
    name               VARCHAR(128) NOT NULL,
    incus_instance_name VARCHAR(128) NOT NULL,
    role               VARCHAR(32)  NOT NULL DEFAULT 'worker',  -- control-plane | worker
    status             VARCHAR(32)  NOT NULL DEFAULT 'pending', -- pending | provisioning | ready | notready | stopped | deleting | error
    server_address     VARCHAR(255),
    is_server          BOOLEAN NOT NULL DEFAULT FALSE,
    error              VARCHAR(1000),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (cluster_id, name),
    UNIQUE (incus_instance_name)
);

CREATE INDEX IF NOT EXISTS idx_k8s_pool_cluster ON kubernetes_node_pool(cluster_id);
CREATE INDEX IF NOT EXISTS idx_k8s_node_cluster ON kubernetes_node(cluster_id);
CREATE INDEX IF NOT EXISTS idx_k8s_node_pool ON kubernetes_node(pool_id);