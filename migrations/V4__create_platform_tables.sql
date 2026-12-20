-- OpenVCP platform tables: VDCs, API keys, integrations, tasks, events, roles.

CREATE TABLE IF NOT EXISTS vdc (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(128) NOT NULL UNIQUE,
    description     VARCHAR(500),
    tenant          VARCHAR(128),
    cpu_cores       INTEGER DEFAULT 0,
    memory_bytes    BIGINT DEFAULT 0,
    storage_bytes   BIGINT DEFAULT 0,
    status          VARCHAR(32) DEFAULT 'active',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_key (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(128) NOT NULL,
    key_hash    VARCHAR(255),
    created     TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used   TIMESTAMPTZ,
    status      VARCHAR(32) DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS integration (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(128) NOT NULL,
    type        VARCHAR(64),
    endpoint    VARCHAR(255),
    status      VARCHAR(32) DEFAULT 'connected',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS task (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(128),
    status          VARCHAR(32) DEFAULT 'pending',
    progress        INTEGER DEFAULT 0,
    target_name     VARCHAR(128),
    target_type     VARCHAR(64),
    error           VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS event (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type        VARCHAR(128),
    severity    VARCHAR(32) DEFAULT 'info',
    source      VARCHAR(128),
    message     VARCHAR(1000),
    target_name VARCHAR(128),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE roles ADD COLUMN IF NOT EXISTS description VARCHAR(500);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS permissions INTEGER DEFAULT 0;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS builtin BOOLEAN DEFAULT FALSE;
