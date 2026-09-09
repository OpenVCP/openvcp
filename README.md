# OpenVCP

**Open Virtual Compute Platform**

Enterprise infrastructure management platform built around Incus for managing virtual machines, containers, clusters, networking, storage and infrastructure resources.

---

## Overview

OpenVCP provides a unified control plane for virtualization infrastructure:

- **OpenVP** — Virtualization & Workloads (VMs, Containers, Templates, Snapshots)
- **OpenVDC** — Datacenter, Cluster, Hosts, Resource Pools, Tenants, Projects
- **Storage** — Local, Shared, Ceph, ZFS, Backups, Snapshots
- **Network** — Bridges, VLANs, VXLAN, OVN, IPAM, Security Groups
- **HA** — Clustering, Quorum, Failover, Fencing
- **Security** — IAM, RBAC, TLS, Audit
- **Management** — API, Tasks, Events
- **Automation** — CLI, Terraform Provider, Webhooks
- **Observability** — Metrics, Logs, Events, Alerts, Health, Capacity Planning

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        OpenVCP UI                                │
│                    React 18 + TypeScript + Ant Design            │
└─────────────────────────────┬───────────────────────────────────┘
                              │ HTTPS / WebSocket
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    OpenVCP Manager                              │
│                  Spring Boot 3.3 + Java 21                      │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐   │
│  │ Auth / RBAC│ │ Inventory  │ │ Scheduler  │ │  Cluster   │   │
│  │  JWT / OAuth│ │ Incus API  │ │  Cron Jobs │ │  Quorum    │   │
│  └────────────┘ └────────────┘ └────────────┘ └────────────┘   │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐   │
│  │  Storage   │ │  Network   │ │   Tasks    │ │  Events    │   │
│  │ ZFS/Ceph   │ │ OVN/VLAN   │ │  Async     │ │  Audit     │   │
│  └────────────┘ └────────────┘ └────────────┘ └────────────┘   │
└─────────────────────────────┬───────────────────────────────────┘
                              │ Internal REST API
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     OpenVCP Agent                                │
│                       Go 1.22+                                   │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐   │
│  │ Incus      │ │ ZFS        │ │ Metrics    │ │  Console   │   │
│  │ Provider   │ │ Provider   │ │ Prometheus │ │  Proxy     │   │
│  └────────────┘ └────────────┘ └────────────┘ └────────────┘   │
└─────────────────────────────┬───────────────────────────────────┘
                              │ Incus REST API / Unix Socket
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Incus                                    │
│              LXC Containers  │  QEMU/KVM VMs                    │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Linux Kernel                                 │
│              LXC  │  KVM  │  ZFS  │  OVN  │  Ceph              │
└─────────────────────────────────────────────────────────────────┘
```

### Observability Stack

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ OpenVCP Agent│────▶│ OTel Collector   │────▶│ VictoriaMetrics  │
│  (Incus/Host)│     │  OTLP :4317/4318 │     │  :8428 (PromQL)  │
└──────────────┘     └──────────────────┘     └────────┬─────────┘
                                                        │
                    ┌───────────────────────────────────┘
                    ▼
          ┌──────────────────────┐
          │ Observability API    │
          │  Go + Gin :8081      │
          │  JWT + RBAC          │
          │  PromQL Proxy        │
          └──────────┬───────────┘
                     │
                     ▼
          ┌──────────────────────┐
          │  Frontend            │
          │  React + Recharts    │
          │  Overview / Metrics  │
          │  Logs / Events       │
          │  Alerts / Health     │
          │  Capacity            │
          └──────────────────────┘
```

---

## UI Screenshots

### Overview Dashboard
![Overview Dashboard](docs/screenshots/overview-dashboard.png)
*Platform health, workload counts, quick access shortcuts, system status*

### Infrastructure — Hosts
![Infrastructure Hosts](docs/screenshots/infrastructure-hosts.png)
*Host inventory with CPU, memory, status, agent version, actions menu*

### Infrastructure — Storage
![Infrastructure Storage](docs/screenshots/infrastructure-storage.png)
*Storage pools, volumes, capacity, usage percentages, driver types*

### Infrastructure — Networks
![Infrastructure Networks](docs/screenshots/infrastructure-networks.png)
*OVN networks, bridges, VLANs, VXLAN, IPAM, security groups*

### Workloads — Containers
![Workloads Containers](docs/screenshots/workloads-containers.png)
*Container list with status, CPU, memory, IP, console access, snapshots*

### Workloads — Virtual Machines
![Workloads VMs](docs/screenshots/workloads-vms.png)
*VM inventory, power management, console, snapshots, migration*

### Workloads — Console
![Workloads Console](docs/screenshots/workloads-console.png)
*xterm.js WebSocket console with full-screen, new-tab, resize support*

### Resources — VDCs
![Resources VDCs](docs/screenshots/resources-vdcs.png)
*Datacenter and cluster hierarchy, resource quotas, tenant isolation*

### Operations — Tasks
![Operations Tasks](docs/screenshots/operations-tasks.png)
*Task execution history, progress, logs, audit trail*

### Operations — Statistics
![Operations Statistics](docs/screenshots/operations-statistics.png)
*Real-time charts: host load, memory, disk usage over time (Recharts)*

### Observability — Overview
![Observability Overview](docs/screenshots/observability-overview.png)
*Platform health, resource usage, alerts summary, quick actions*

### Observability — Metrics
![Observability Metrics](docs/screenshots/observability-metrics.png)
*PromQL query builder, preset queries, time-series results table*

### Observability — Logs
![Observability Logs](docs/screenshots/observability-logs.png)
*Structured log viewer with search, level filter, pagination*

### Observability — Events
![Observability Events](docs/screenshots/observability-events.png)
*Event stream with severity, type, resource, search and filters*

### Observability — Alerts
![Observability Alerts](docs/screenshots/observability-alerts.png)
*Alert rules management, firing/resolved/pending status, CRUD modal*

### Observability — Health
![Observability Health](docs/screenshots/observability-health.png)
*Component health checks: VictoriaMetrics, OTel Collector, API, Incus, DB*

### Observability — Capacity
![Observability Capacity](docs/screenshots/observability-capacity.png)
*Storage pool usage, instance resource utilization, capacity forecasting*

### Administration — Users
![Admin Users](docs/screenshots/admin-users.png)
*User management, roles, API keys, audit trail*

### Administration — RBAC
![Admin RBAC](docs/screenshots/admin-rbac.png)
*Role management, permission matrix, policy assignment*

### Settings
![Settings](docs/screenshots/settings.png)
*Platform configuration, integrations, branding, about*

---

## Quick Start

```bash
# Prerequisites
# - Linux (Rocky Linux 10+, Ubuntu 24.04+, Debian 12+)
# - Git, Java 21+, Node.js 22+, Go 1.22+
# - Incus installed on target hosts

# Clone
git clone https://github.com/rsdenck/openvcp.git
cd openvcp

# Build all components
make build

# Run tests
make test

# Deploy observability stack
cd observability
docker-compose up -d

# Start services
systemctl start victoriametrics otelcol observability-api
```

---

## Component Structure

```
openvcp/
├── backend/
│   └── openvcp-manager/          # Spring Boot 3.3 (Java 21)
│       ├── openvcp-api-gateway   # REST API, Security, JWT
│       ├── openvcp-auth          # Authentication, OAuth2
│       ├── openvcp-rbac          # Roles, Permissions
│       ├── openvcp-inventory     # Incus, Hosts, Instances
│       ├── openvcp-storage       # ZFS, Ceph, NFS, S3
│       ├── openvcp-network       # OVN, VLAN, IPAM
│       ├── openvcp-scheduler     # Cron, Workers
│       ├── openvcp-cluster       # Quorum, HA
│       ├── openvcp-tasks         # Async Tasks, Logs
│       ├── openvcp-events        # Event Bus, Audit
│       └── openvcp-reconciler    # State Reconciliation
├── frontend/
│   └── openvcp-ui/               # React 18 + TypeScript + Vite
│       ├── src/
│       │   ├── pages/            # Page components
│       │   │   ├── dashboard/    # Overview
│       │   │   ├── workloads/    # Containers, VMs, Console
│       │   │   ├── infrastructure/ # Hosts, Storage, Networks
│       │   │   ├── resources/    # VDCs, Clusters
│       │   │   ├── operations/   # Tasks, Statistics
│       │   │   ├── observability/ # Overview, Metrics, Logs...
│       │   │   └── administration/ # Users, Roles, Settings
│       │   ├── components/       # Reusable components
│       │   ├── layouts/          # AppLayout, AuthLayout
│       │   ├── services/         # API client (axios + TanStack Query)
│       │   └── store/            # Zustand state management
│       └── package.json
├── agent/
│   └── openvcp-agent/            # Go 1.22+ metrics agent
│       ├── cmd/agent/            # CLI entry point
│       ├── pkg/collector/        # Incus metrics collector
│       ├── pkg/otel/             # OTLP exporter
│       ├── Makefile
│       └── scripts/              # systemd, logrotate
├── observability/
│   ├── victoriametrics/          # VictoriaMetrics config + systemd
│   ├── otelcol/                  # OTel Collector config + systemd
│   ├── api/                      # Go Observability API (Gin)
│   │   ├── cmd/observability-api/
│   │   ├── internal/
│   │   │   ├── config/           # YAML config
│       │   ├── handler/          # HTTP handlers
│       │   ├── middleware/       # JWT, RBAC, CORS
│       │   └── victoriametrics/  # PromQL client
│   │   ├── config.yaml
│   │   ├── Dockerfile
│   │   └── Makefile
│   ├── docker-compose.yaml       # Full stack deployment
│   └── api/                      # Python MVP (legacy)
├── deploy/                       # Ansible, Terraform
├── scripts/                      # Utility scripts
└── docs/                         # Documentation
```

---

## Technology Stack

| Layer | Technology | Version |
|-------|------------|---------|
| **Frontend** | React | 18.2 |
| | TypeScript | 5.3 |
| | Vite | 5.0 |
| | Ant Design | 5.14 |
| | TanStack Query | 5.17 |
| | Recharts | 2.12 |
| | Zustand | 4.5 |
| **Backend** | Spring Boot | 3.3 |
| | Java | 21 |
| | PostgreSQL | 16 |
| | Flyway | 10.17 |
| | Hibernate | 6.4 |
| | MapStruct | 1.5 |
| **Agent** | Go | 1.22 |
| | Incus Client | 6.x |
| | Prometheus Client | 1.17 |
| | OpenTelemetry | 1.21 |
| **Observability** | VictoriaMetrics | 1.93 |
| | OTel Collector | 0.106 |
| | Go Gin | 1.9 |
| | PromQL | Native |
| **Infrastructure** | Incus | 6.x |
| | ZFS | 2.2 |
| | OVN | 23.x |
| | Ceph | Reef |

---

## API Endpoints

### Core Manager (`/api/v1`)

| Domain | Endpoints |
|--------|-----------|
| **Auth** | `POST /auth/login`, `POST /auth/refresh` |
| **Dashboard** | `GET /dashboard/stats` |
| **Hosts** | `GET /hosts`, `GET /hosts/{id}` |
| **Instances** | `GET /instances`, `GET /instances/{id}`, `POST /instances/{id}/console` |
| **Storage** | `GET /storage-pools`, `GET /volumes` |
| **Networks** | `GET /networks`, `GET /networks/{id}` |
| **Tasks** | `GET /tasks`, `GET /tasks/{id}` |
| **Events** | `GET /events` |
| **Audit** | `GET /audit` |
| **Users** | `GET /users`, `POST /users`, `PUT /users/{id}` |
| **Roles** | `GET /roles`, `POST /roles` |

### Observability API (`/api/v1/observability`)

| Domain | Endpoints |
|--------|-----------|
| **Health** | `GET /health/live`, `GET /health/ready`, `GET /health` |
| **Metrics** | `GET /metrics?query=`, `POST /metrics/query`, `GET /metrics/latest`, `GET /metrics/series` |
| **Instances** | `GET /instances`, `GET /instances/{name}/metrics` |
| **Repositories** | `GET /repositories`, `GET /repositories/{name}/stats` |
| **Alerts** | `GET /alerts`, `POST /alerts`, `PUT /alerts/{id}`, `DELETE /alerts/{id}` |

### PromQL Examples

```promql
# Host load average
openvcp_host_load1

# Memory usage percentage
openvcp_host_memory_used_bytes / openvcp_host_memory_bytes * 100

# Instance CPU usage (nanoseconds)
openvcp_instance_cpu_usage_nanoseconds{instance="web-01"}

# Memory usage per instance
openvcp_instance_memory_usage_bytes{instance="db-01"}

# Storage pool usage
openvcp_storage_pool_used_bytes

# Network traffic
rate(openvcp_instance_network_rx_bytes[5m])
rate(openvcp_instance_network_tx_bytes[5m])
```

---

## Deployment

### Systemd Services

```bash
# VictoriaMetrics
systemctl enable --now victoriametrics

# OTel Collector
systemctl enable --now otelcol

# Observability API
systemctl enable --now observability-api

# OpenVCP Manager
systemctl enable --now openvcp-manager

# OpenVCP Agent (on each host)
systemctl enable --now openvcp-agent
```

### Docker Compose (Development)

```bash
cd observability
docker-compose up -d
```

### Configuration Files

| Service | Config Path |
|---------|-------------|
| VictoriaMetrics | `/etc/victoriametrics/config.yaml` |
| OTel Collector | `/etc/otelcol/config.yaml` |
| Observability API | `/etc/observability-api/config.yaml` |
| OpenVCP Manager | `/etc/openvcp/manager.env` |
| OpenVCP Agent | `/etc/openvcp/agent.yaml` |

---

## RBAC Permissions

| Permission | Description |
|------------|-------------|
| `observability.view` | View observability dashboards |
| `observability.metrics.query` | Execute PromQL queries |
| `observability.metrics.view` | View metrics dashboards |
| `observability.logs.view` | View logs |
| `observability.events.view` | View events |
| `observability.alerts.view` | View alerts |
| `observability.alerts.manage` | Create/edit/delete alerts |
| `observability.health.view` | View health checks |
| `observability.capacity.view` | View capacity planning |
| `backup.view` | View backup jobs |
| `backup.execute` | Execute backup jobs |
| `backup.restore` | Execute restore jobs |
| `instance.console` | Access instance console |
| `instance.manage` | Start/stop/restart instances |

---

## Security

- **mTLS** between Manager and Incus (client certificates + CA pinning)
- **JWT** authentication with RS256 signing
- **RBAC** with fine-grained permissions
- **Audit logging** for all mutating operations
- **Secrets** stored in PostgreSQL with encryption
- **TLS** enforced on all external endpoints
- **Network policies** via OVN ACLs

---

## Monitoring & Alerting

### Key Metrics to Alert On

| Metric | Warning | Critical |
|--------|---------|----------|
| `openvcp_host_load1` | > 2.0 | > 4.0 |
| `openvcp_host_memory_used_bytes / openvcp_host_memory_bytes` | > 80% | > 90% |
| `openvcp_storage_pool_used_bytes / capacity` | > 80% | > 90% |
| `openvcp_instance_up` | == 0 | == 0 |
| `openvcp_agent_up` | == 0 | == 0 |

### Health Endpoints

| Service | Endpoint |
|---------|----------|
| Observability API | `GET /health/live`, `GET /health/ready` |
| VictoriaMetrics | `GET /health` |
| OTel Collector | `GET /health` |
| OpenVCP Manager | `GET /actuator/health` |
| OpenVCP Agent | `GET /healthz` |

---

## Documentation

- [Architecture](docs/01-architecture/architecture.md)
- [API Reference](docs/13-api/rest.md)
- [Frontend Development](docs/09-frontend/react.md)
- [Agent Deployment](docs/10-agent/agent.md)
- [Observability Stack](docs/11-observability/stack.md)
- [Backup & DR](docs/12-backup/disaster-recovery.md)
- [GitOps Workflow](docs/18-roadmap/roadmap.md)

---

## License

Apache 2.0 — see [LICENSE](LICENSE)

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

---

## Security

See [SECURITY.md](SECURITY.md)

---

## Support

- **Issues**: [GitHub Issues](https://github.com/rsdenck/openvcp/issues)
- **Discussions**: [GitHub Discussions](https://github.com/rsdenck/openvcp/discussions)
- **Documentation**: [docs/](docs/)

---

*OpenVCP — Open Virtual Compute Platform*  
*Enterprise Infrastructure Management for Incus*