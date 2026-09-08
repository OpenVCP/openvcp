-- Upgrade VDC: organize infrastructure as Datacenter / Cluster / Hosts.

ALTER TABLE vdc ADD COLUMN IF NOT EXISTS datacenter VARCHAR(128);
ALTER TABLE vdc ADD COLUMN IF NOT EXISTS cluster_name VARCHAR(128);
