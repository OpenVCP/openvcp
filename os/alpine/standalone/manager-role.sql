-- Local Manager role. Peer authentication and read-only access to the v1 tables.
CREATE ROLE openvcp LOGIN;
GRANT SELECT ON users, roles, user_roles, host, task, event, audit_log TO openvcp;
