-- Host connection metadata for remote host registration
-- (Proxmox-like "add node"): management address, SSH credentials.

ALTER TABLE host ADD COLUMN IF NOT EXISTS management_ip VARCHAR(64);
ALTER TABLE host ADD COLUMN IF NOT EXISTS port INTEGER DEFAULT 8445;
ALTER TABLE host ADD COLUMN IF NOT EXISTS ssh_username VARCHAR(64);
ALTER TABLE host ADD COLUMN IF NOT EXISTS auth_type VARCHAR(16) DEFAULT 'ssh-key';
ALTER TABLE host ADD COLUMN IF NOT EXISTS auth_secret VARCHAR(4000);