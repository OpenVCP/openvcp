-- Zones (availability zones) and Clusters (compute clusters).
-- Hosts referenced by name from the registered `host` registry.

CREATE TABLE IF NOT EXISTS zones (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(128) NOT NULL UNIQUE,
    description VARCHAR(500),
    hosts       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clusters (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(128) NOT NULL UNIQUE,
    description VARCHAR(500),
    zone        VARCHAR(128),
    hosts       TEXT,
    status      VARCHAR(32) DEFAULT 'active',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);