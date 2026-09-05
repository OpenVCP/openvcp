# Agent Security

## Threat Model

| Threat | Mitigation |
|--------|------------|
| Agent impersonation | mTLS with Manager CA, certificate rotation |
| Incus socket hijacking | Agent runs as non-root, Unix socket permissions |
| Command injection | No shell execution, Go stdlib only |
| Data exfiltration | Metrics only, no instance data in metrics |
| Replay attacks | gRPC TLS, timestamps in heartbeats |
| Privilege escalation | Minimal capabilities (CAP_DAC_OVERRIDE, CAP_SYS_ADMIN) |

## mTLS Certificate Management

### Manager CA
- Generated on first Manager start
- Root CA: `/etc/openvcp/certs/ca.pem` (valid 10 years)
- Private key: `/etc/openvcp/certs/ca-key.pem` (stored in Vault/HSM in production)

### Agent Certificates
1. Agent generates CSR on first boot
2. Sends CSR to Manager via `RegisterHost` RPC
3. Manager signs CSR with CA
4. Returns: agent cert + CA chain
5. Agent stores in `/etc/openvcp/certs/`
6. Background renewal at 60 days before expiry (90 day validity)

### Incus Certificates (if remote)
- Manager provisions client cert for Agent
- Stored in `/etc/openvcp/certs/engine-client.{pem,key}`
- Same rotation schedule

## File Permissions

| Path | Owner | Mode |
|------|-------|------|
| `/etc/openvcp/agent.yaml` | root:openvcp-agent | 640 |
| `/etc/openvcp/agent.env` | root:openvcp-agent | 640 |
| `/etc/openvcp/certs/*.pem` | root:openvcp-agent | 644 |
| `/etc/openvcp/certs/*-key.pem` | root:openvcp-agent | 640 |
| `/var/lib/openvcp-agent/` | openvcp-agent:openvcp-agent | 750 |

## Systemd Hardening

```ini
[Service]
User=openvcp-agent
Group=openvcp-agent
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
RestrictNamespaces=yes
LockPersonality=yes
MemoryDenyWriteExecute=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
RemoveIPC=yes
PrivateDevices=yes
DevicePolicy=closed
DeviceAllow=char-kvm rw
DeviceAllow=block-loop rw
AmbientCapabilities=CAP_DAC_OVERRIDE CAP_SYS_ADMIN
CapabilityBoundingSet=CAP_DAC_OVERRIDE CAP_SYS_ADMIN
```

## SELinux Policy

Custom `openvcp_agent_t` domain:
- Allow `openvcp_agent_t` to connect to `incus_var_lib_t` (Unix socket)
- Allow `openvcp_agent_t` to manage `openvcp_agent_var_lib_t` (own data)
- Allow `openvcp_agent_t` to read `openvcp_agent_etc_t` (config)
- Allow `openvcp_agent_t` to bind to ports 9091, 9100
- Deny all other network connections

## Capabilities

| Capability | Purpose |
|------------|---------|
| CAP_DAC_OVERRIDE | Access Incus socket (group permissions) |
| CAP_SYS_ADMIN | Mount operations for storage (if needed) |

## Audit Logging

All security-relevant events logged to journald:
- Agent registration (CSR submission)
- Certificate rotation
- Configuration changes
- Task execution (start, success, failure)
- Heartbeat anomalies
- Incus operation failures

## Network Security

- Agent only connects to Manager (port 9090)
- Agent metrics endpoint (9100) bound to localhost or management network only
- No inbound connections from tenant networks
- Incus socket access via group membership, not network