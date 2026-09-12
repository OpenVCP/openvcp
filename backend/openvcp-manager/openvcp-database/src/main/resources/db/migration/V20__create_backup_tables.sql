-- openvcp-backup: native backup engine state.
-- Policies describe what to protect and when; recovery points are the
-- immutable point-in-time archives produced by each policy run.

CREATE TABLE IF NOT EXISTS backup_policy (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name             VARCHAR(128) NOT NULL UNIQUE,
    description      VARCHAR(500),
    target_type      VARCHAR(32)  NOT NULL DEFAULT 'instance', -- instance | all
    target           VARCHAR(128),                             -- instance name or '*'
    project          VARCHAR(128) NOT NULL DEFAULT 'default',
    interval_minutes INTEGER NOT NULL DEFAULT 1440,
    cron             VARCHAR(64),
    retention_count  INTEGER NOT NULL DEFAULT 7,
    enabled          BOOLEAN NOT NULL DEFAULT TRUE,
    status           VARCHAR(32) NOT NULL DEFAULT 'idle',      -- idle | running | error
    last_status      VARCHAR(16),
    last_error       VARCHAR(1000),
    last_run_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recovery_point (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_id     UUID NOT NULL REFERENCES backup_policy(id) ON DELETE CASCADE,
    instance_name VARCHAR(128) NOT NULL,
    project       VARCHAR(128) NOT NULL DEFAULT 'default',
    archive_path  VARCHAR(1000),
    archive_size  BIGINT NOT NULL DEFAULT 0,
    status        VARCHAR(16) NOT NULL DEFAULT 'running',      -- running | completed | failed
    error         VARCHAR(1000),
    snapshot_name VARCHAR(128),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_recovery_point_policy ON recovery_point(policy_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_point_instance ON recovery_point(instance_name, project);