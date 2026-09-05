# OpenVCP Components

## Control Plane Components

### openvcp-manager (Spring Boot)
**Location**: `backend/openvcp-manager/`

| Module | Responsibility |
|--------|----------------|
| `api-gateway` | REST controllers, OpenAPI, WebSocket, request routing |
| `auth` | Authentication (OIDC, LDAP, JWT), session management |
| `rbac` | Roles, permissions, policies, tenant/project scoping |
| `inventory` | Aggregated view of hosts, instances, networks, storage |
| `scheduler` | Placement algorithms, resource accounting, affinity/anti-affinity |
| `cluster` | Cluster membership, HA, fencing, quorum |
| `storage` | Storage pools, volumes, snapshots, backups, Ceph/ZFS integration |
| `network` | Networks, IPAM, security groups, OVN integration |
| `tasks` | Async task queue, progress tracking, retries, cancellation |
| `events` | Event store, audit log, notifications |
| `reconciler` | Desired vs actual state comparison, drift detection |

### Database (PostgreSQL)
**Schema**: `docs/11-database/data-model.md`
- Tenants, Projects, Users, Roles
- Clusters, Hosts, Resource Pools
- Instances (VMs, Containers), Templates, Images
- Networks, IPAM, Security Groups
- Storage Pools, Volumes, Snapshots, Backups
- Tasks, Events, Alarms
- Settings, Audit Log

### Cache (Redis)
- Session storage
- Distributed locks (scheduler, reconciliation)
- Pub/sub for real-time updates
- Rate limiting

### Message Queue (Future)
- Task queue backend (currently in-DB, may move to Kafka/RabbitMQ)

## Data Plane Components

### openvcp-agent (Go)
**Location**: `agent/openvcp-agent/`

| Package | Responsibility |
|---------|----------------|
| `host` | Registration, heartbeat, maintenance mode, system info |
| `engine` | Engine client wrapper, instance lifecycle, console, metrics |
| `network` | OVN northbound, bridge/VLAN/VXLAN config, IPAM allocation |
| `storage` | Volume operations, snapshot/backup, pool management |
| `metrics` | Collection (host, instance, network, storage) → Prometheus |
| `tasks` | Local task execution, streaming progress to Manager |
| `update` | Self-update from Manager |

### Incus (External)
- Manages VMs (QEMU/KVM) and Containers (LXC)
- Clustering for HA
- Projects for multi-tenancy at engine level
- Images, Profiles, Snapshots, Backups

## Frontend Components

### openvcp-ui (React + TypeScript)
**Location**: `frontend/openvcp-ui/`

| Area | Pages/Components |
|------|------------------|
| Dashboard | Overview, cluster health, resource utilization, recent tasks, alerts |
| Infrastructure | Datacenters, Clusters, Hosts (list, detail, actions) |
| Workloads | VMs, Containers, Images, Templates, Snapshots |
| Resources | Storage (pools, volumes), Networks, IP Pools |
| Operations | Tasks, Events, Alarms |
| Administration | Users, Roles, Authentication, Settings, Audit |

## Automation Components

### openvcp-cli (Go)
**Location**: `cli/openvcp-cli/`
- Commands for all CRUD operations
- Output formats: table, json, yaml
- Config profiles, shell completion

### terraform-provider-openvcp (Go)
**Location**: `terraform/terraform-provider-openvcp/`
- Resources: tenant, project, cluster, host, network, instance, volume, template
- Data sources for read-only access
- Published to Terraform Registry

## Appliance Components

### Installer
**Location**: `appliance/installer/`
- Ansible playbooks / shell scripts
- ISO generation (Loray/KIWI)
- PXE boot support

### System
**Location**: `appliance/system/`
- systemd units for Manager, Agent, PostgreSQL, Redis, Incus
- Hardening (SELinux, firewall, auditd)
- Log rotation, log forwarding

### Images
**Location**: `appliance/images/`
- VM templates (Cloud-Init ready)
- Container images (base OS, specialized)

## Infrastructure as Code

### Network
**Location**: `infrastructure/network/`
- Physical switch configs (future)
- VLAN allocations
- BGP/OSPF configs (future)

### Storage
**Location**: `infrastructure/storage/`
- Ceph cluster definitions
- ZFS pool layouts
- Backup target configs

### Cluster
**Location**: `infrastructure/cluster/`
- Manager cluster topology
- PostgreSQL HA (Patroni)
- Redis HA (Sentinel/Cluster)
- etcd/Consul (future)

### Hosts
**Location**: `infrastructure/hosts/`
- Host inventory (Ansible/Terraform)
- BIOS/RAID/NIC configs
- Incus installation playbooks