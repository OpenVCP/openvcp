-- Zones gain a parent Datacenter reference (Datacenter -> Zone -> Cluster -> Host).
ALTER TABLE zones ADD COLUMN IF NOT EXISTS datacenter VARCHAR(128);