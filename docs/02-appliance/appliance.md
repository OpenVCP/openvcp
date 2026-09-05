# Appliance Overview

The OpenVCP Appliance is a pre-packaged, hardened Linux distribution that includes the complete OpenVCP stack for rapid deployment.

## Components

| Component | Version | Purpose |
|-----------|---------|---------|
| Base OS | Rocky Linux 10 / Ubuntu 24.04 LTS | Minimal, security-hardened |
| Kernel | 6.6+ LTS | KVM, LXC, VXLAN, OVN support |
| Incus | Latest stable | Virtualization engine |
| OpenVCP Manager | Latest | Control plane (Spring Boot) |
| OpenVCP Agent | Latest | Data plane (Go) |
| PostgreSQL | 16+ | Primary database |
| Redis | 7+ | Cache, locks, pub/sub |
| Prometheus | 2.47+ | Metrics collection |
| Node Exporter | 1.7+ | Host metrics |
| Grafana | 10+ | Dashboards (optional) |

## Installation Methods

### 1. ISO Installer (Recommended)
- Bootable ISO with guided/automated install
- Disk partitioning, network, credentials
- Generates appliance with all services enabled

### 2. PXE/Netboot
- For automated fleet deployment
- Kickstart/Cloud-Init driven
- Integrates with Foreman, MAAS, Cobbler

### 3. VM Image (QCOW2/RAW)
- Pre-installed for cloud/VMware/Proxmox
- Cloud-Init for first-boot configuration

### 4. Container (Future)
- Rootless Podman/Docker for development
- Not for production control plane

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Appliance OS                           │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                  systemd                             │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │   │
│  │  │ Manager │ │ Agent   │ │ Incus   │ │ Postgres│   │   │
│  │  │ Service │ │ Service │ │ Service │ │ Service │   │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘   │   │
│  │       │           │           │           │          │   │
│  │  ┌────▼───────────▼───────────▼───────────▼────┐    │   │
│  │  │           Shared Storage (local/NFS)       │    │   │
│  │  └────────────────────────────────────────────┘    │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## Configuration

### First Boot
1. Network configuration (DHCP/static)
2. Hostname, domain, timezone
3. Root password / SSH keys
4. OpenVCP initial setup:
   - Cluster name / join existing
   - Admin user creation
   - TLS certificates (self-signed or ACME)
   - Storage backend selection

### Configuration Files
```
/etc/openvcp/
├── manager.yaml          # Manager config
├── agent.yaml            # Agent config
├── engine/                # Engine config (preseed)
├── postgresql/           # Postgres config
├── redis/                # Redis config
├── prometheus/           # Prometheus config
├── certs/                # TLS certificates
└── license/              # License (if enterprise)
```

### Environment-Specific Overlays
```
/etc/openvcp/
├── manager.yaml
├── manager.d/
│   ├── development.yaml
│   ├── staging.yaml
│   └── production.yaml
```

## Security Hardening

### OS Level
- Minimal package set (no X11, no printing, no bluetooth)
- SELinux Enforcing (targeted policy + custom openvcp module)
- Firewall: nftables (only required ports)
- Auditd: All security-relevant events
- AIDE: File integrity monitoring
- Kernel params: `sysctl.d/99-openvcp-hardening.conf`

### Service Level
- All services run as dedicated non-root users
- systemd hardening: `ProtectSystem=strict`, `PrivateTmp=yes`, `NoNewPrivileges=yes`
- mTLS for all inter-service communication
- No default passwords — all generated on first boot

### Network
- Management interface: dedicated NIC/VLAN
- Data interfaces: separate NICs for tenant traffic
- No direct internet access required (air-gap capable)

## Ports

| Port | Protocol | Service | Direction |
|------|----------|---------|-----------|
| 22 | TCP | SSH | Inbound (mgmt) |
| 80 | TCP | HTTP → HTTPS redirect | Inbound |
| 443 | TCP | HTTPS (Manager API/UI) | Inbound |
| 8443 | TCP | Incus API (cluster) | Inbound/Outbound |
| 9090 | TCP | Manager gRPC (Agent) | Inbound |
| 9100 | TCP | Node Exporter / Agent metrics | Inbound |
| 5432 | TCP | PostgreSQL | Local/Cluster |
| 6379 | TCP | Redis | Local/Cluster |
| 9093 | TCP | Alertmanager | Internal |
| 9090 | TCP | Prometheus | Internal |

## Upgrade Process

### In-Place Upgrade
```bash
# Download upgrade package
openvcp-appliance upgrade download --version 1.1.0

# Pre-flight checks
openvcp-appliance upgrade check

# Apply (with automatic rollback on failure)
openvcp-appliance upgrade apply
```

### Rolling Upgrade (Cluster)
1. Drain host (migrate instances)
2. Upgrade appliance
3. Rejoin cluster
4. Repeat for next host

### Rollback
- Btrfs/ZFS snapshots before upgrade
- `openvcp-appliance upgrade rollback` restores previous state

## Backup & Recovery

### Appliance Backup
```bash
openvcp-appliance backup create --target /backup/appliance-$(date +%F).tar.gz
```
Includes: configs, certificates, database dump, Incus images (metadata only)

### Disaster Recovery
1. Fresh appliance install
2. `openvcp-appliance restore --from /backup/appliance-2024-01-15.tar.gz`
3. Rejoin cluster (if clustered)

## Development Build

```bash
# Build appliance ISO
cd appliance/installer
make iso

# Output: build/openvcp-1.0.0-amd64.iso
# Verify: sha256sum build/openvcp-1.0.0-amd64.iso
```

## References
- [Installation Guide](installation.md)
- [Boot Process](boot-process.md)
- [Services](services.md)
- [Filesystem](filesystem.md)
- [Configuration](configuration.md)
- [Upgrades](upgrades.md)
- [Recovery](recovery.md)