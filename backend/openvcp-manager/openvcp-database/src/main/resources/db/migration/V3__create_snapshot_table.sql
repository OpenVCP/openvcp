-- OpenVCP snapshot metadata.
-- The physical snapshot is executed by Incus on the storage backend; this
-- table keeps the OpenVCP-level metadata (retention, description, status).

CREATE TABLE IF NOT EXISTS snapshot (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id         VARCHAR(128) NOT NULL,
    name                VARCHAR(255) NOT NULL,
    description         VARCHAR(500),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at          TIMESTAMPTZ,
    status              VARCHAR(32) NOT NULL DEFAULT 'active',
    storage_pool        VARCHAR(128),
    incus_snapshot_name VARCHAR(255) NOT NULL,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_snapshot_instance ON snapshot(instance_id);
