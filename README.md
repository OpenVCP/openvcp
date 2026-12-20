# Openvcp

Openvcp 2.0 is an Alpine Linux x86_64 appliance in development. The standalone profile brings the Manager, native compute agent, Engine, PostgreSQL, console and **ovc** internal command line together on one system.

- [Standalone build, kernel and boot validation](os/README.md)
- [ovc mc and ovc ct inside the appliance](https://github.com/OpenVCP/ovc) · [Terraform provider](https://github.com/OpenVCP/provider-openvcp) · [Data protection](https://github.com/OpenVCP/openvcp-backup)
- [Manager setup and node enrollment](control-plane/README.md)
- [Migration status and tests](docs/v2/progresso.md)

The lab image is for isolated testing. Hardware-accelerated boot and nested KVM have been tested in an isolated lab. Persistent installation and production cutover remain pending.

## Legacy architecture reference

The sections below document the earlier architecture retained during migration. Refer to the links above for the native 2.0 profile.

OpenVCP provides a high-level platform on top of Incus: infrastructure management, automation, multi-tenancy, observability, self-service operations, and a complete API-driven model.

Instead of exposing raw Incus operations directly, OpenVCP introduces a platform model with clear, separate domains:

```text
Users
  |
  +-- Web UI
  +-- CLI
  +-- Terraform
  +-- API clients
  |
  v
OpenVCP API
  |
  v
OpenVCP Manager
  |
  +-- PostgreSQL
  |
  +-- OpenVCP Agent
          |
          v
        Incus
          |
          +-- Containers
          +-- Virtual Machines
          +-- Images
          +-- Templates
          +-- Snapshots
          |
          +-- Storage (ZFS / NFS / Ceph)
          |
          +-- Networking
```

The underlying infrastructure is **real and observable**. OpenVCP acts purely as the management and orchestration layer — it never fabricates hosts, containers, storage, metrics, or operational state.

---

## Project Goals

Container and virtualization infrastructure management with:

- Host, cluster, and zone management
- Workload lifecycle (containers, VMs, images, templates, snapshots)
- Storage and network management
- Multi-tenancy, projects, and resource isolation
- Virtual Data Centers (VDCs) with quotas
- API-first infrastructure as code (Terraform, CLI)
- Centralized tasks and events
- Observability and health monitoring
- Self-service and automation

---

## Core Architecture

```text
+-----------------------------------------------------------+
|                       OpenVCP                            |
|                                                           |
|  +----------------+  +----------------+  +-------------+ |
|  |   Web UI       |  |      CLI       |  |  Terraform  | |
|  | React + TS     |  |      ovc       |  |   Provider  | |
|  +-------+--------+  +-------+--------+  +------+------+-+
|          |                   |                  |         |
|          +-------------------+------------------+         |
|                              |                            |
|                       OpenVCP API                         |
|                              |                            |
|                       OpenVCP Manager                    |
|                              |                            |
|                +-------------+-------------+              |
|                |                           |              |
|          PostgreSQL                OpenVCP Agent          |
|                                            |              |
+--------------------------------------------|--------------+
                                             |
                                             v
                                          Incus
                                             |
                 +---------------------------+----------------------+
                 |                           |                      |
             Containers                 Networking              Storage
                                                                    |
                                                        +-----------+-----------+
                                                        |           |           |
                                                       ZFS         NFS         Ceph
```

The observability stack runs alongside:

```text
OpenVCP Agent ──▶ OTel Collector ──▶ VictoriaMetrics
                                         │
                                         ▼
                              Observability API (Go + Gin, JWT/RBAC)
                                         │
                                         ▼
                              Frontend (Overview, Metrics, Logs,
                                         Events, Alerts, Health, Capacity)
```

---

## Design Principles

### Real Infrastructure

OpenVCP operates against real infrastructure only. It must never use fabricated hosts, containers, storage pools, metrics, network interfaces, capacity values, or operational states. If a resource does not exist, OpenVCP does not invent it.

### No Mock Infrastructure

Mock data is not part of the production architecture. Test fixtures are allowed only in automated tests; production interfaces always represent actual platform state.

### Explicit Feature State

Unimplemented features are communicated explicitly — `NOT_IMPLEMENTED`, `UNAVAILABLE`, or HTTP `501 Not Implemented` — never silently.

### Incus as the Engine

Incus remains the container and virtualization engine. OpenVCP provides the control plane, platform abstraction, orchestration, API, UI, and operational model around it — it does not replace it.

### API-First

The UI, CLI, and Terraform provider consume the same OpenVCP API. Business logic is not duplicated across clients.

---

## Platform Model

OpenVCP organizes infrastructure into five major domains:

```text
Infrastructure     Workloads     Resources     Operations     Observability
```

### Infrastructure

Physical and platform resources: **Hosts**, **Clusters**, **Zones**, **Storage** (ZFS/NFS/Ceph), **Network**.

### Workloads

What actually executes applications: **Containers**, **Container Groups**, **Applications**, **Images**, **Templates**, **Snapshots**, **Virtual Machines**.

### Resources

Logical capacity and allocation: **Virtual Data Centers** with quotas (CPU, memory, storage), tenants, and projects. Infrastructure that *exists* is kept separate from capacity that is *allocated*.

### Operations

Actions and state changes: **Tasks** (create/start/stop/delete container, snapshot, clone, network, storage…) and **Events** (host joined, container started, storage degraded…).

### Observability

Health and behavior of OpenVCP and its infrastructure: **Overview**, **Metrics**, **Logs**, **Alerts**, **Dashboards**, **Health**, **Capacity**. Backed by Prometheus/VictoriaMetrics and Grafana.

---

## Protection & Backup

OpenVCP includes a full Backup / Disaster Recovery layer:

- **Backup policies** with schedules and retention
- **Recovery points** (point-in-time snapshots/archives)
- **Repositories** (local store + PBS remote datastores)
- **Backup runs** history with status and logs
- **Disaster Recovery** overview (RPO, protected instances, data protected)
- **Snapshots** management at workload level

---

## Technology Stack

| Component                       | Technology      |
| ------------------------------- | --------------- |
| Host OS                         | Rocky Linux     |
| Container/Virtualization Engine | Incus           |
| Backend                         | Spring Boot (Java 21) |
| ORM                             | JPA / Hibernate |
| Database                        | PostgreSQL      |
| Connection Pool                 | HikariCP        |
| Database Migration              | Flyway          |
| Frontend                        | React + Ant Design |
| Frontend Language               | TypeScript      |
| Agent / Observability API       | Go              |
| IaC                             | Terraform       |
| Metrics                         | Prometheus / VictoriaMetrics |
| Dashboards                      | Grafana         |
| Local Storage                   | ZFS             |
| Shared Storage                  | NFS             |
| Distributed Storage             | Ceph            |

---

## Repository Structure

```text
openvcp/
├── backend/
│   └── openvcp-manager/           # Spring Boot (Java 21) multi-module
│       ├── openvcp-api-gateway    # REST API, security, CORS, Profile
│       ├── openvcp-auth           # JWT auth
│       ├── openvcp-rbac           # Roles & permissions
│       ├── openvcp-inventory      # Instances, hosts, images,
│       │                          #   backups, storage pools, quotas,
│       │                          #   compute/memory/ip allocators
│       ├── openvcp-database       # Entities + Flyway migrations
│       ├── openvcp-storage        # Storage pools
│       ├── openvcp-network        # Networks
│       ├── openvcp-scheduler      # Cron jobs
│       ├── openvcp-cluster        # Clusters
│       ├── openvcp-tasks          # Async tasks & statistics
│       ├── openvcp-events         # Events
│       ├── openvcp-common         # Shared utilities
│       └── openvcp-reconciler     # State reconciliation
├── frontend/
│   └── openvcp-ui/                # React 18 + TS + Ant Design
│       └── src/
│           ├── pages/             # dashboard, workloads, resources,
│           │                      #   observability, protection, admin
│           ├── components/        # InstanceCreateModal (wizard),
│           │                      #   InstanceSettingsModal, StatPanel,
│           │                      #   PageHeader, EmptyState…
│           ├── services/          # axios + TanStack Query
│           └── theme/             # CSS variables / theming
├── agent/
│   └── openvcp-agent/             # Go host/Incus metrics agent
├── observability/
│   ├── victoriametrics/           # VM config + systemd
│   ├── otelcol/                   # OTel Collector config + systemd
│   └── api/                       # Go observability API (Gin)
├── appliance/                     # Modular appliance manifests
├── deploy/                        # Ansible / Terraform
├── infrastructure/
├── cli/openvcp-cli/               # ovc CLI
├── docs/                          # Documentation
├── kubernetes/                    # Kubernetes layer notes
└── prompts/                       # Development/architecture notes
```

---

## Quick Start

```bash
# Prerequisites: Rocky Linux 10+ / Ubuntu 24.04+ / Debian 12+,
# Git, Java 21+, Node.js 22+, Go 1.22+, PostgreSQL, Incus on target hosts

git clone --recurse-submodules https://github.com/OpenVCP/openvcp.git openvcp
cd openvcp

make build          # Build all components
make test           # Run tests

# Backend
cd backend/openvcp-manager
./mvnw -pl openvcp-api-gateway -am package -DskipTests

# Frontend
cd frontend/openvcp-ui
npm install && npm run build

# Observability stack
cd observability
docker-compose up -d

# Deploy services (per host)
systemctl enable --now openvcp-agent
systemctl enable --now openvcp-manager
```

---

## Key API Endpoints (`/api/v1`)

| Domain | Endpoints |
|--------|-----------|
| **Auth** | `POST /auth/login`, `POST /auth/refresh` |
| **Hosts** | `GET /hosts`, `POST /hosts`, `PUT /hosts/{id}`, `GET/PUT /hosts/{id}/config` |
| **Instances** | `GET /instances`, `POST /instances` (create), `PATCH/PUT /instances/{name}`, `DELETE /instances/{name}` |
| **Profiles** | `GET /profiles` |
| **Images** | `GET/POST/DELETE /images` |
| **Snapshots** | `GET/POST/DELETE /snapshots` |
| **Templates** | `GET/POST/DELETE /templates`, upload/download |
| **Storage** | `GET /storage-pools`, `GET /volumes` |
| **Networks** | `GET /networks` |
| **Resource Pools** | `GET /resource-pools` |
| **Quotas** | `GET /quotas` |
| **Compute / Memory / IPs** | `GET /compute`, `GET /memory`, `GET /ips` |
| **VDCs** | `GET/POST/PUT/DELETE /vdcs`, `GET /vdcs/{id}/quotas` |
| **Backup** | `GET /backup/overview`, `/backup/policies`, `/backup/recovery-points`, `/backup/jobs`, `/backup/dr/overview` |
| **Tasks** | `GET /tasks`, `GET /tasks/statistics` |
| **Events / Audit** | `GET /events`, `GET /audit` |
| **Observability** | `/health/*`, `/metrics`, `/alerts`, `/instances/{name}/metrics` |

---

## Deployment

### Systemd Services

```bash
systemctl enable --now victoriametrics
systemctl enable --now otelcol
systemctl enable --now observability-api
systemctl enable --now openvcp-manager
systemctl enable --now openvcp-agent      # on each target host
```

### Configuration Files

| Service | Config Path |
|---------|-------------|
| OpenVCP Manager | `/etc/openvcp/manager.env` (incus URL, DB, keystore) |
| Observability API | `/etc/observability-api/config.yaml` |
| OTel Collector | `/etc/otelcol/config.yaml` |
| VictoriaMetrics | `/etc/victoriametrics/config.yaml` |
| OpenVCP Agent | `/etc/openvcp/agent.yaml` |

---

## Security

- mTLS between the Manager and Incus (client certificates + CA pinning)
- JWT authentication (RS256) with refresh
- RBAC with fine-grained permissions
- Audit logging for all mutating operations
- Secrets stored encrypted
- TLS enforced on all external endpoints
- Internal platform services kept on a private network (e.g. `10.124.0.0/24`)

---

## Current Status

OpenVCP is in active development against real infrastructure.

| Domain | Item | Status |
|--------|------|--------|
| **Infrastructure** | Hosts config/register, Zones/Clusters CRUD | ✅ |
| **Storage** | NFS/ZFS pool create/config/delete/validate | ✅ |
| | CEPH | ⚠️ Blocked (no upstream EL10 packages) |
| **Networks** | OVS L2/L3 creation (DHCP/DNS/Gateway/NAT, `managed`) | ✅ |
| **Workloads** | Containers: real resource application (CPU/memory/swap/disk) via 6-step wizard | ✅ |
| | Container Settings: all LXC config keys (compute, storage, network, security, startup, env, cloud-init, raw) | ✅ |
| | VMs, Templates, Snapshots | ✅ |
| **Resources** | VDC quotas + usage recalculation | ✅ |
| | Pools / Quotas / Compute / Memory / IPs pages wired to real data | ✅ |
| **Operations** | Tasks + statistics (Postgres aggregations), Events | ✅ |
| **Observability** | Host/LXC metrics → VictoriaMetrics; Logs/Events real; Alerts computed | ✅ PARTIAL |
| **Protection** | Backup policies, recovery points, jobs, runs, DR overview, repositories, PBS integration | ✅ |
| **Administration** | Users edit/toggle/groups, change password, API keys, integrations | ✅ |

**Roadmap areas (not yet implemented):** container groups and applications abstractions, advanced scheduling/HA, distributed workload orchestration, chargeback/billing, RBAC expansion, full multi-tenancy hierarchy (organizations/projects), CLI and Terraform provider completion.

---

## Documentation

- [Architecture](docs/)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [License](LICENSE)

---

## License

Apache 2.0 — see [LICENSE](LICENSE)

---

*OpenVCP — Open Virtual Container Platform*  
*Built on Incus. Designed for real infrastructure.*