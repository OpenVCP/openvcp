# Data Plane Architecture

## OpenVCP Agent

### Role
The Agent runs on every host managed by OpenVCP. It is the bridge between the Control Plane (Manager) and the Virtualization Engine (Incus).

### Responsibilities
1. **Host Registration** — Register with Manager, receive configuration
2. **Heartbeat** — Periodic health/status reports
3. **Incus Operations** — Proxy instance/network/storage commands
4. **Network Management** — Configure OVN, bridges, VLANs, VXLAN
5. **Storage Management** — Volume lifecycle, snapshots, backups
6. **Metrics Collection** — Host, instance, network, storage metrics
7. **Task Execution** — Run long-running operations, stream progress
8. **Self-Update** — Pull new version from Manager, restart

### Architecture
```
┌─────────────────────────────────────────────────────────────┐
│                     OpenVCP Agent                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  gRPC Server │  │  Incus Client│  │  Metrics     │      │
│  │  (mTLS)      │  │  (Unix/HTTPS)│  │  Collector   │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                 │                 │               │
│         ▼                 ▼                 ▼               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    Task Engine                       │    │
│  │  (Async execution, progress streaming, retries)     │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
         │
         │ gRPC (mTLS)
         ▼
┌─────────────────────────────────────────────────────────────┐
│                     OpenVCP Manager                         │
└─────────────────────────────────────────────────────────────┘
```

### gRPC Interface

See `docs/01-architecture/control-plane.md` for full protobuf definition.

### Incus Integration

#### Connection
- Local: Unix socket `/var/lib/openvcp/engine.sock`
- Remote: HTTPS with client certificate (for clustered Incus)
- Authentication: Manager-provided certificates (mTLS)

#### Operations
| Operation | Incus API | Notes |
|-----------|-----------|-------|
| List instances | GET /1.0/instances | Recursive=true for full details |
| Create instance | POST /1.0/instances | Source: image/profile, config overrides |
| Start/Stop/Restart | PUT /1.0/instances/{name}/state | Action: start, stop, restart, freeze |
| Delete instance | DELETE /1.0/instances/{name} | Force option for running |
| Console | GET /1.0/instances/{name}/console | WebSocket, VGA/serial |
| Exec | POST /1.0/instances/{name}/exec | Command execution |
| Snapshots | POST /1.0/instances/{name}/snapshots | Name, expiry |
| Migration | POST /1.0/instances/{name}/migrate | Live migration target host |

#### Projects (Multi-tenancy)
- Each OpenVCP Project maps to an Incus Project
- Quotas enforced at Incus level (limits.instances, limits.cpu, etc.)
- Network/Storage isolation via Incus project features

### Network Management

#### OVN Northbound
- Agent runs `ovn-nbctl` / uses OVN NB DB client
- Logical switches, routers, ACLs, load balancers
- Integration with Manager's IPAM for allocation

#### Linux Bridge / VLAN / VXLAN
- `ip link`, `bridge`, `vconfig` / `ip link add type vlan`
- VXLAN: `ip link add type vxlan` with remote endpoints
- Persistent config via NetworkManager / systemd-networkd / netplan

#### IPAM
- Manager allocates IPs from pools
- Agent applies via cloud-init (VM) or Incus network config (Container)
- DHCP/DNS via dnsmasq (Incus managed) or external

### Storage Management

#### Storage Pools
- Types: dir, lvm, lvmthin, zfs, ceph, btrfs, lvmcluster
- Agent creates/manages pools via Incus storage API
- Ceph: requires `ceph.conf` + keyring on host

#### Volumes
- Block (VM disks) and Filesystem (Container rootfs, custom mounts)
- Snapshots: `inucs storage-volume snapshot`
- Backups: `openvcp-engine export` → tarball → storage pool / object store

### Metrics Collection

#### Sources
- **Host**: `/proc`, `sysfs`, `ipmitool`, `smartctl`, `lscpu`, `free`
- **Instances**: Incus `/1.0/instances/{name}/state` (CPU, memory, network, disk)
- **Network**: `ip -s link`, `ovn-sbctl`, `tc -s qdisc`
- **Storage**: `lvs`, `zpool`, `ceph df`, `df`

#### Export
- Prometheus exposition format on `:9100/metrics`
- Push to Manager (gRPC streaming) for aggregation
- Node Exporter compatible labels

### Configuration

```yaml
# /etc/openvcp/agent.yaml
agent:
  id: "host-01"                    # Set by Manager on registration
  name: "openvcp-node-01"
  labels:
    zone: "zone-a"
    role: "compute"
  
manager:
  endpoint: "manager.openvcp.internal:9090"
  ca_cert: "/etc/openvcp/certs/manager-ca.pem"
  client_cert: "/etc/openvcp/certs/agent-cert.pem"
  client_key: "/etc/openvcp/certs/agent-key.pem"
  
engine:
  socket: "/var/lib/openvcp/engine.sock"
  # endpoint: "https://openvcp-engine-cluster:8443"
  # project: "openvcp"
  
metrics:
  listen: ":9100"
  interval: 30s
  
log:
  level: "info"
  format: "json"
  output: "journald"
```

### Security

- **mTLS**: All gRPC communication mutually authenticated
- **Certificates**: Issued by Manager's internal CA (auto-rotated)
- **Least Privilege**: Agent runs as non-root user (`openvcp-agent`)
- **Engine Access**: Via Engine socket (group `openvcp-engine`) or client cert
- **File Permissions**: Config 600, certs 400, keys 400
- **SELinux**: Custom policy for agent_t domain

### Health Checks

- **Liveness**: gRPC health check (GRPC_HEALTH_CHECKING)
- **Readiness**: Incus connectivity + Manager connectivity
- **Startup**: Registration complete + first heartbeat sent

### Upgrade Process
1. Manager detects version mismatch
2. Manager pushes new binary to Agent (gRPC stream)
3. Agent validates signature/checksum
4. Agent writes to staging path, swaps binary atomically
5. Agent signals systemd to restart (`systemctl reload openvcp-agent`)
6. Agent re-registers with Manager