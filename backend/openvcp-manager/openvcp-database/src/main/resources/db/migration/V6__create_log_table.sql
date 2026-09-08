-- Platform log entries (aggregated logs for the UI).

CREATE TABLE IF NOT EXISTS log_entry (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp   TIMESTAMPTZ NOT NULL DEFAULT now(),
    level       VARCHAR(16) DEFAULT 'INFO',
    source      VARCHAR(128),
    message     VARCHAR(2000)
);
