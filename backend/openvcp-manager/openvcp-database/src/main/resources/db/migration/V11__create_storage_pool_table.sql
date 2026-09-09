-- Storage pool metadata (cluster/zone affinity + display data).
-- Driver classification: dir/zfs = local, nfs/ceph = distributed.

CREATE TABLE IF NOT EXISTS storage_pool (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(128) NOT NULL UNIQUE,
    driver      VARCHAR(32),
    cluster     VARCHAR(128),
    zone        VARCHAR(128),
    description VARCHAR(500),
    source      VARCHAR(500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);