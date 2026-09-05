# OpenVCP Terminology

## Core Concepts

| Term | Definition |
|------|------------|
| **OpenVCP** | Open Virtual Compute Platform — the overall platform |
| **OpenVP** | Open Virtualization Platform — workload management (VMs, containers) |
| **OpenVDC** | Open Virtual Data Center — infrastructure management (datacenters, clusters, hosts) |
| **Incus** | The virtualization engine (LXC + QEMU/KVM) |
| **Control Plane** | OpenVCP Manager (Spring Boot) + API + Database |
| **Data Plane** | OpenVCP Agents + Incus hosts |
| **Appliance** | Pre-packaged OpenVCP installation (ISO, VM image) |

## Infrastructure

| Term | Definition |
|------|------------|
| **Datacenter** | Top-level logical grouping (physical location) |
| **Cluster** | Group of hosts sharing resources, HA domain |
| **Host** | Physical/server running Incus (OpenVCP Node) |
| **Resource Pool** | Aggregated CPU/Memory/Storage from cluster |
| **Zone** | Failure domain within a datacenter |

## Workloads

| Term | Definition |
|------|------------|
| **Virtual Machine (VM)** | QEMU/KVM instance with full hardware virtualization |
| **Container** | LXC instance with OS-level virtualization |
| **Instance** | Generic term for VM or Container |
| **Image** | Bootable disk image (VM) or rootfs tarball (Container) |
| **Template** | Pre-configured image with metadata for rapid deployment |
| **Profile** | Incus profile defining device/config defaults |
| **Snapshot** | Point-in-time copy of instance state |
| **Backup** | Export of instance + volumes for disaster recovery |

## Networking

| Term | Definition |
|------|------------|
| **Network** | Logical L2 segment (bridge, VLAN, VXLAN, OVN) |
| **Bridge** | Linux bridge connecting instances to physical NIC |
| **VLAN** | IEEE 802.1Q tagged network |
| **VXLAN** | Overlay network (RFC 7348) |
| **OVN** | Open Virtual Network (distributed virtual switching) |
| **IPAM** | IP Address Management (pools, allocations, reservations) |
| **Security Group** | Stateful firewall rules applied to instances |

## Storage

| Term | Definition |
|------|------------|
| **Storage Pool** | Backend storage (dir, lvm, zfs, ceph, btrfs) |
| **Volume** | Block or filesystem storage attached to instance |
| **Bucket** | S3-compatible object storage (future) |
| **Snapshot** | Point-in-time volume copy |
| **Backup** | Exported volume image |

## Multi-Tenancy

| Term | Definition |
|------|------------|
| **Tenant** | Isolated organization/unit with own resources |
| **Project** | Logical grouping within tenant (apps, environments) |
| **Quota** | Resource limits (CPU, RAM, Storage, Instances, Networks) |
| **RBAC** | Role-Based Access Control (roles, permissions, policies) |

## Operations

| Term | Definition |
|------|------------|
| **Task** | Long-running async operation (create, migrate, backup) |
| **Event** | Immutable operational record (audit trail) |
| **Alarm** | Active alert requiring attention |
| **Reconciliation** | Process converging desired → actual state |
| **Desired State** | Configuration declared in Git/database |
| **Actual State** | Runtime state from Incus/Agents |

## API

| Term | Definition |
|------|------------|
| **REST API** | Synchronous HTTP/JSON API |
| **WebSocket** | Real-time updates (events, metrics, console) |
| **OpenAPI** | Machine-readable API specification |
| **SDK** | Language-specific client libraries |

## Statuses

| Status | Applies To | Meaning |
|--------|------------|---------|
| `RUNNING` | Instance | Active and healthy |
| `STOPPED` | Instance | Powered off |
| `STARTING` | Instance | Booting up |
| `STOPPING` | Instance | Shutting down |
| `PAUSED` | Instance | CPU frozen (VM) |
| `ERROR` | Instance/Task | Failed state |
| `UNKNOWN` | Instance | State indeterminate |
| `PENDING` | Task | Queued |
| `RUNNING` | Task | Executing |
| `SUCCESS` | Task | Completed successfully |
| `FAILED` | Task | Failed |
| `CANCELLED` | Task | Cancelled by user |