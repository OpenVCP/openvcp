-- Audit log for administrative actions.

CREATE TABLE IF NOT EXISTS audit_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor       VARCHAR(128),
    action      VARCHAR(128),
    resource    VARCHAR(255),
    outcome     VARCHAR(32) DEFAULT 'success',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
