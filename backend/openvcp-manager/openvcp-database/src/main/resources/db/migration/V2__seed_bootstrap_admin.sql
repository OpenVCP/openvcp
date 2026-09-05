-- Bootstrap administrator account for initial platform access.
-- This is standard first-run bootstrapping (like Kubernetes/Harbor default admin),
-- not mock/demo data. Password hash is bcrypt, real and verifiable.
-- Username: openvcp / Password: openvcp (must be rotated after first login).

INSERT INTO users (username, email, display_name, password_hash, enabled)
VALUES (
    'openvcp',
    'openvcp@openvcp.local',
    'OpenVCP Administrator',
    '$2a$10$OPcbB3lnkwHkL7Kq17hhHOCNHlILrgTpkC58oASm2elxycKpcULCS',
    TRUE
)
ON CONFLICT (username) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u, roles r
WHERE u.username = 'openvcp' AND r.name = 'ADMIN'
ON CONFLICT DO NOTHING;
