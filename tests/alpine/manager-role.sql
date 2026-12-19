-- Disposable CI cluster only. No password, no write or DDL privileges.
CREATE ROLE openvcp LOGIN;
GRANT SELECT ON users, roles, user_roles, host, task, event, audit_log TO openvcp;
