# OpenVCP Architecture

## Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        OpenVCP UI                               │
│                    React + TypeScript                           │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                         HTTPS / WebSocket
                                 │
┌────────────────────────────────▼────────────────────────────────┐
│                      OpenVCP Manager                            │
│                        Spring Boot                              │
│  ┌─────────────┬─────────────┬─────────────┬─────────────┐     │
│  │   API       │   RBAC      │  Inventory  │  Scheduler  │     │
│  │  Gateway    │   /Auth     │   Service   │   Service   │     │
│  └─────────────┴─────────────┴─────────────┴─────────────┘     │
│  ┌─────────────┬─────────────┬─────────────┬─────────────┐     │
│  │  Cluster    │  Storage    │  Network    │  Tasks/     │     │
│  │  Service    │  Service    │  Service    │  Events     │     │
│  └─────────────┴─────────────┴─────────────┴─────────────┘     │
│                          │                                      │
│                   Internal gRPC                                  │
└──────────────────────────┼──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      OpenVCP Agent                              │
│  ┌─────────────┬─────────────┬─────────────┬─────────────┐      │
│  │   Host      │   Incus     │   Network   │   Storage   │      │
│  │   Mgmt      │   Client    │   Mgmt      │   Mgmt      │      │
│  └─────────────┴─────────────┴─────────────┴─────────────┘      │
│                          │                                      │
│                     Incus API                                    │
└──────────────────────────┼──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                         Incus                                   │
│  ┌─────────────────────┬─────────────────────┐                 │
│  │       QEMU          │         LXC         │                 │
│  │      (VMs)          │     (Containers)    │                 │
│  └─────────────────────┴─────────────────────┘                 │
└────────────────────────────────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                      Linux Kernel                               │
│                   KVM + LXC + Network Stack                     │
└────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

### OpenVCP UI (Frontend)
- **Technology**: React 18+, TypeScript, Vite, TanStack Query, Zustand, Ant Design
- **Responsibilities**: Dashboard, inventory browsing, wizard forms, real-time updates via WebSocket
- **Communication**: REST API + WebSocket to Manager

### OpenVCP Manager (Control Plane)
- **Technology**: Spring Boot 3.x, Java 21, PostgreSQL, Redis
- **Responsibilities**:
  - API Gateway (REST, OpenAPI, WebSocket)
  - Authentication (OIDC, LDAP, local) + Authorization (RBAC)
  - Inventory aggregation (hosts, instances, networks, storage)
  - Scheduling (placement, affinity, resource accounting)
  - Cluster management (membership, HA, fencing)
  - Storage orchestration (pools, volumes, snapshots, backups)
  - Network orchestration (networks, IPAM, security groups, OVN)
  - Task queue (async operations, progress, retries)
  - Event store (audit, notifications)
  - Reconciliation engine (desired vs actual state)

### OpenVCP Agent (Data Plane)
- **Technology**: Go 1.22+, gRPC, Incus Go client
- **Responsibilities**:
  - Host lifecycle (register, heartbeat, maintenance)
  - Incus operations proxy (instance CRUD, console, metrics)
  - Network configuration (OVN, bridges, VLAN, VXLAN)
  - Storage operations (volume create, attach, snapshot)
  - Metrics collection (host, instance, network, storage)
  - Local task execution (file ops, scripts)
  - Self-update capability

### Incus (Virtualization Engine)
- **Role**: Execution engine for VMs and Containers
- **API**: REST over Unix socket / HTTPS
- **Features**: Images, profiles, projects, clustering, snapshots, migration

## Data Flow

### Instance Creation (Sync Path)
```
POST /api/v1/instances
    │
    ▼
Manager: Validate, authorize, persist desired state
    │
    ▼
Scheduler: Select host (resource accounting, affinity)
    │
    ▼
Manager: Create Task (PENDING → RUNNING)
    │
    ▼
gRPC → Agent: CreateInstance request
    │
    ▼
Agent → Incus: POST /1.0/instances
    │
    ▼
Incus: Create VM/Container
    │
    ▼
Agent: Stream progress → Manager (WebSocket)
    │
    ▼
Manager: Update Task (SUCCESS), persist actual state
    │
    ▼
Response: 202 Accepted + Task ID
```

### Reconciliation (Async Path)
```
Git Push / API Update
    │
    ▼
Manager: Detect desired state change
    │
    ▼
Reconciler: Compare desired vs actual (from Agent/Incus)
    │
    ▼
Drift detected?
    ├── No → No action
    └── Yes → Create Task → Execute → Update actual state
```

## Communication Protocols

| Path | Protocol | Purpose |
|------|----------|---------|
| UI → Manager | HTTPS (REST) + WSS | CRUD, queries, real-time updates |
| Manager → Agent | gRPC (mTLS) | Commands, streaming |
| Agent → Incus | HTTP/Unix + HTTPS | Instance lifecycle, config |
| Manager ↔ DB | JDBC (PostgreSQL) | Persistent state |
| Manager ↔ Cache | Redis Protocol | Sessions, locks, pub/sub |
| Manager → Metrics | Prometheus Pushgateway / Pull | Metrics export |

## Security Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│                    DMZ / Public Network                     │
│  ┌─────────────┐                                            │
│  │  Load       │                                            │
│  │  Balancer   │                                            │
│  └──────┬──────┘                                            │
└─────────┼────────────────────────────────────────────────────┘
          │ HTTPS (TLS 1.3)
┌─────────▼────────────────────────────────────────────────────┐
│                  OpenVCP Manager                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  mTLS (Agent CA)                                    │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────┬────────────────────────────────────────────────────┘
          │ gRPC (mTLS)
┌─────────▼────────────────────────────────────────────────────┐
│              OpenVCP Agents (per host)                       │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Incus API (Unix socket / HTTPS with client cert)   │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────┬────────────────────────────────────────────────────┘
          │
┌─────────▼────────────────────────────────────────────────────┐
│                      Incus Hosts                             │
└──────────────────────────────────────────────────────────────┘
```

## Deployment Models

### All-in-One (Development/Small)
- Single host: Manager + Agent + Incus + PostgreSQL + Redis
- Suitable for: Dev, test, edge, small deployments

### Distributed (Production)
- 3+ Manager nodes (HA, PostgreSQL cluster, Redis Sentinel/Cluster)
- N Agent nodes (workers)
- External load balancer
- Shared storage (Ceph/NFS) for HA

### Multi-Site
- Per-site Manager cluster
- Global Manager for federation (future)
- Cross-site replication (async)

## Scaling Limits (Target)

| Component | Limit |
|-----------|-------|
| Clusters per Manager | 100 |
| Hosts per Cluster | 1000 |
| Instances per Host | 500 |
| Total Instances | 50,000 |
| Networks per Cluster | 1000 |
| Storage Pools per Cluster | 100 |
| Concurrent Tasks | 10,000 |
| API RPS (95th pct < 200ms) | 10,000 |