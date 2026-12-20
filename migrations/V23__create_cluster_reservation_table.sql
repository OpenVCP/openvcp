-- Durable pending placements for the native cluster scheduler.
-- Writes happen only through the SECURITY DEFINER functions declared in
-- os/alpine/standalone/manager-role.sql; the Manager reloads them at startup.
CREATE TABLE cluster_reservation (
  reservation_key text PRIMARY KEY CHECK (char_length(reservation_key) BETWEEN 1 AND 128),
  node text NOT NULL CHECK (char_length(node) BETWEEN 1 AND 253),
  kind text NOT NULL CHECK (kind IN ('lxc','qemu')),
  vcpu bigint NOT NULL CHECK (vcpu > 0),
  memory_bytes bigint NOT NULL CHECK (memory_bytes > 0),
  disk_bytes bigint NOT NULL CHECK (disk_bytes > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);