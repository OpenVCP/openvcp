-- Registered compute hosts (Incus servers) managed by OpenVCP.
-- A host is registered through POST /api/v1/hosts only after the manager
-- successfully reaches its Incus endpoint (real handshake, no fake rows).

CREATE TABLE IF NOT EXISTS host (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           VARCHAR(128) NOT NULL UNIQUE,
    incus_url      VARCHAR(255),
    zone           VARCHAR(128) DEFAULT 'default',
    description    VARCHAR(500),
    status         VARCHAR(32) DEFAULT 'registered',
    cpu_cores      INTEGER DEFAULT 0,
    cpu_threads    INTEGER DEFAULT 0,
    memory_bytes   BIGINT DEFAULT 0,
    agent_version  VARCHAR(64),
    engine_version VARCHAR(64),
    registered_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);