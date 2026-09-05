# Appliance Dependencies

## Minimum Versions

| Component | Minimum Version | Recommended | Notes |
|-----------|----------------|-------------|-------|
| Linux Kernel | 6.6 LTS | 6.6+ | KVM, LXC, VXLAN, OVN support |
| Base OS | Rocky Linux 10 / Ubuntu 24.04 LTS | Latest LTS | Minimal install |
| systemd | 255+ | 255+ | Service management |
| Incus | 6.0+ | Latest stable | Virtualization engine |
| QEMU/KVM | 8.0+ | 8.2+ | VM support |
| LXC | 5.0+ | 6.0+ | Container support |
| Open vSwitch | 3.0+ | 3.2+ | OVN dependency |
| NetworkManager | 1.44+ | 1.46+ | Network config persistence |
| PostgreSQL | 16+ | 16.x | Primary database |
| Redis | 7+ | 7.2+ | Cache, locks, pub/sub |
| Java | 21 LTS | Temurin 21 | Spring Boot 3.x |
| Node.js | 22 LTS | 22.x | Frontend build |
| Go | 1.22+ | 1.22+ | Agent, CLI, Terraform |
| Python | 3.12+ | 3.12+ | Ansible, scripts |
| Ansible | 9+ | 9.x | Appliance installer |
| Terraform | 1.7+ | 1.8+ | Infrastructure as Code |
| Docker/Podman | 24+ / 4.6+ | Latest | Container runtime |
| Prometheus | 2.47+ | 2.48+ | Metrics |
| Node Exporter | 1.7+ | 1.8+ | Host metrics |
| Grafana | 10+ | 10.4+ | Dashboards (optional) |
| Loki | 2.9+ | 2.9+ | Logs (optional) |
| Tempo | 2.3+ | 2.3+ | Traces (optional) |

## Hardware Requirements

### Manager Node (Minimum)
- CPU: 4 cores
- RAM: 8 GB
- Disk: 50 GB SSD
- Network: 1 Gbps

### Manager Node (Production)
- CPU: 8+ cores
- RAM: 16+ GB
- Disk: 200+ GB NVMe
- Network: 10+ Gbps

### Worker Host (Minimum)
- CPU: 4 cores (with VT-x/AMD-V)
- RAM: 8 GB
- Disk: 100 GB SSD
- Network: 1 Gbps

### Worker Host (Production)
- CPU: 16+ cores
- RAM: 64+ GB
- Disk: 500+ GB NVMe (OS) + Ceph/NFS for volumes
- Network: 25+ Gbps

### Cluster (3 Manager Nodes + N Workers)
- Shared storage for PostgreSQL (Ceph/NFS) or local with Patroni streaming replication
- Redis Sentinel: 3 dedicated nodes or co-located
- Load balancer (HAProxy, NGINX, cloud LB) for Manager API

## Storage Backends

| Backend | Minimum Version | Notes |
|---------|----------------|-------|
| dir | N/A | Development only |
| lvm | lvm2 2.03+ | Requires VG |
| lvmthin | lvm2 2.03+ | Requires VG with thin pool |
| zfs | ZFS 2.1+ | Requires zpool |
| btrfs | btrfs-progs 6.0+ | Requires btrfs filesystem |
| ceph | Ceph 17 (Reef)+ | Requires Ceph cluster |
| cephfs | Ceph 17+ | Requires Ceph cluster |

## Network Requirements

- **Management Network**: Dedicated VLAN for Manager/Agent/Incus communication
- **Tenant Networks**: VLAN/VXLAN/OVN for instance traffic
- **Storage Network**: Dedicated VLAN for Ceph/iSCSI/NFS (recommended)
- **DNS**: Working DNS for all hostnames (or /etc/hosts)
- **NTP**: Chrony/NTP synchronized across all nodes
- **Firewall**: nftables/iptables managed by OpenVCP (ports documented in appliance.md)

## Security Requirements

- SELinux: Enforcing (targeted policy + custom openvcp module)
- Firewall: nftables (only required ports open)
- Auditd: All security events logged
- AIDE: File integrity monitoring
- SSH: Key-only, non-root, non-standard port (recommended)
- TLS: 1.3 only, modern ciphers
- Certificates: Internal CA (Manager), Let's Encrypt or custom for public endpoints