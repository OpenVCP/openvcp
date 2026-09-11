CREATE TABLE IF NOT EXISTS tenant (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(128) NOT NULL UNIQUE,
    description VARCHAR(500),
    external_id VARCHAR(128) UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    vdc_id UUID REFERENCES vdc(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);