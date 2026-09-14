-- Persist the Incus image fingerprint produced when a recovery point archive
-- is published during the backup run. Restore reuses this image instead of
-- re-uploading the identical archive (which Incus rejects with
-- "Image with same fingerprint already exists").

ALTER TABLE recovery_point
    ADD COLUMN IF NOT EXISTS image_fingerprint VARCHAR(128);