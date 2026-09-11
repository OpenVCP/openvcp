# Open Virtual Container Platform
# OpenVCP

## Open Virtual Container Platform

OpenVCP is an open-source infrastructure platform for managing container workloads, compute resources, storage, networking, and distributed infrastructure through a unified control plane.

OpenVCP is designed around **Incus as its container and virtualization engine**, providing a higher-level platform for infrastructure management, automation, multi-tenancy, observability, and self-service operations.

The project aims to provide a professional infrastructure platform without hiding the underlying infrastructure behind simulated resources or artificial data.

---

## Overview

OpenVCP provides a control plane above Incus.

Instead of exposing individual Incus operations directly to users, OpenVCP introduces a complete platform model:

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
          +-- Applications
          +-- Images
          +-- Templates
          +-- Snapshots
          |
          +-- Storage
          |     +-- ZFS
          |     +-- NFS
          |     +-- Ceph
          |
          +-- Networking
```

The underlying infrastructure remains real and observable. OpenVCP acts as the management and orchestration layer.

---

## Project Goals

OpenVCP is being designed to provide:

* Container infrastructure management
* Host and cluster management
* Workload lifecycle management
* Storage management
* Network management
* Multi-tenancy
* Projects and resource isolation
* Virtual Data Centers
* API-driven infrastructure management
* Infrastructure as Code
* CLI-based administration
* Centralized task management
* Event management
* Observability
* Infrastructure health monitoring
* Self-service operations
* Automation

The project is intended to evolve into a complete infrastructure platform rather than a simple graphical interface for Incus.

---

## Core Architecture

OpenVCP follows a layered architecture.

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

---

## Design Principles

### Real Infrastructure

OpenVCP must operate against real infrastructure.

The platform must not use fabricated hosts, containers, storage pools, metrics, network interfaces, capacity values, or operational states.

If a resource does not exist, OpenVCP must not invent one.

### No Mock Infrastructure

Mock data is not part of the production architecture.

Development environments may use controlled test fixtures where explicitly required by automated testing, but production interfaces must represent actual platform state.

### Explicit Feature State

When a feature is not implemented, the platform should communicate that explicitly.

Examples:

```text
NOT_IMPLEMENTED
UNAVAILABLE
```

APIs may return:

```text
HTTP 501 Not Implemented
```

when an operation is intentionally not available.

### Incus as the Engine

Incus is the underlying container and virtualization engine.

OpenVCP does not attempt to replace Incus.

OpenVCP provides the control plane, platform abstraction, orchestration, API, UI, automation, and operational model around it.

### API-First

The Web UI, CLI, Terraform provider, and external integrations should consume the same OpenVCP API.

```text
                  OpenVCP API
                 /     |      \
                /      |       \
              UI      CLI    Terraform
```

Business logic should not be duplicated across clients.

### Modular Architecture

OpenVCP is composed of independent services and components.

The project does not depend on a single all-in-one application architecture.

---

# Platform Model

OpenVCP organizes infrastructure into five major domains.

```text
Infrastructure
Workloads
Resources
Operations
Observability
```

These domains have different responsibilities and should not duplicate one another.

---

## Infrastructure

Infrastructure represents the physical and platform resources on which OpenVCP operates.

```text
Infrastructure
├── Hosts
├── Clusters
├── Zones
├── Storage
└── Network
```

### Hosts

Physical or virtual systems running the OpenVCP Agent and Incus.

### Clusters

Groups of hosts participating in a common infrastructure environment.

### Zones

Logical infrastructure boundaries used to organize clusters and resources.

### Storage

Storage infrastructure available to OpenVCP.

Examples include:

```text
ZFS
NFS
Ceph
```

Infrastructure Storage describes where storage exists and how it is provided.

### Network

Network infrastructure used by hosts and workloads.

---

# Workloads

Workloads represent the resources that actually execute applications and services.

```text
Workloads
├── Containers
├── Container Groups
├── Applications
├── Images
├── Templates
└── Snapshots
```

## Containers

The primary workload type in OpenVCP.

Containers are managed through Incus while OpenVCP provides the platform-level lifecycle and management interface.

## Container Groups

Logical groups of related containers.

## Applications

Higher-level abstractions composed of multiple related workloads.

## Images

Base operating system or application images used to create workloads.

## Templates

Reusable workload definitions.

## Snapshots

Point-in-time states of workloads.

---

# Resources

Resources represent infrastructure capacity and logical allocation.

```text
Resources
└── Virtual Data Centers
```

Virtual Data Centers provide a logical boundary for allocating infrastructure resources to tenants, projects, or other organizational units.

Infrastructure resources and resource allocations are intentionally separated.

```text
Infrastructure
    |
    +-- Storage that exists
    +-- Network that exists
    +-- Hosts that exist

Resources
    |
    +-- Capacity allocated
    +-- Resources consumed
    +-- VDCs
```

---

# Operations

Operations represent actions and state changes occurring within the platform.

```text
Operations
├── Tasks
└── Events
```

## Tasks

Tasks represent operations being executed.

Examples:

```text
Create container
Start container
Stop container
Delete container
Create snapshot
Clone workload
Create network
Provision storage
```

## Events

Events represent significant changes or occurrences within the platform.

Examples:

```text
Host joined cluster
Container started
Container stopped
Storage degraded
Network changed
Service became unavailable
```

Operations are separate from observability.

---

# Observability

Observability provides visibility into the health and behavior of OpenVCP and its infrastructure.

The observability domain is intended to include:

```text
Observability
├── Overview
├── Metrics
├── Logs
├── Alerts
├── Dashboards
└── Health
```

The planned observability stack includes:

* Prometheus
* Grafana

Observability should cover both the OpenVCP control plane and the underlying infrastructure.

```text
OpenVCP
├── API
├── Manager
├── Agent
├── UI
└── Database

Infrastructure
├── Hosts
├── Incus
├── Containers
├── Storage
└── Network
```

---

# Storage Architecture

OpenVCP is designed to support multiple storage models.

```text
OpenVCP Storage
|
+-- Local
|   +-- ZFS
|
+-- Shared
|   +-- NFS
|
+-- Distributed
    +-- Ceph
```

## ZFS

ZFS provides local storage for hosts.

The initial platform storage pool is:

```text
openvcp-zfs
```

ZFS is managed at the host/infrastructure level and exposed to Incus.

## NFS

NFS provides shared storage capabilities.

It can be used where shared storage is required without depending exclusively on distributed storage.

## Ceph

Ceph provides distributed storage capabilities.

The planned OpenVCP distributed storage model is:

```text
openvcp-ceph
```

Ceph belongs to the infrastructure/storage layer and is not intended to be deployed as ordinary application workloads inside Incus containers.

---

# Networking Architecture

OpenVCP separates infrastructure networking from workload networking.

The host provides the underlying network connectivity and Incus provides workload-level networking.

A dedicated internal network is planned for OpenVCP services.

Example:

```text
10.124.0.0/24
```

The architecture is intended to minimize unnecessary exposure of internal services.

The OpenVCP UI may provide external access while internal services remain on the private platform network.

---

# OpenVCP Agent

The OpenVCP Agent runs directly on the host.

```text
Rocky Linux
|
+-- OpenVCP Agent
|
+-- Incus
|
+-- ZFS
|
+-- Network
```

The Agent provides the bridge between the OpenVCP control plane and the local infrastructure.

Responsibilities include operations involving:

* Incus
* Host resources
* Storage
* Networking
* Local services
* System state

The Agent is not deployed as an ordinary Incus workload.

---

# Software Architecture

## Backend

The primary backend stack is:

```text
Spring Boot
JPA
Hibernate
HikariCP
Flyway
PostgreSQL
```

The backend is responsible for:

* Business logic
* API implementation
* Infrastructure orchestration
* State management
* Authentication and authorization
* Database persistence
* Task management
* Event processing
* Agent communication

---

# Frontend

The OpenVCP Web UI is based on:

```text
React
TypeScript
```

The frontend should provide a professional infrastructure management experience focused on:

* clarity;
* operational visibility;
* resource hierarchy;
* workload lifecycle;
* infrastructure health;
* automation;
* self-service.

The UI must reflect actual backend capabilities.

It must not expose controls that silently perform no operation or display fabricated state.

---

# CLI

OpenVCP provides a dedicated command-line client:

```text
ovc
```

The CLI is intended to provide an Incus-like administrative experience while operating against the OpenVCP API.

Example commands:

```bash
ovc host list
ovc host show <host>

ovc container list
ovc container show <container>
ovc container start <container>
ovc container stop <container>

ovc cluster list
ovc storage list
ovc network list
```

The exact command structure is under active development.

The CLI should not contain an independent infrastructure control plane.

```text
ovc
 |
 v
OpenVCP API
 |
 v
OpenVCP Manager
 |
 v
OpenVCP Agent
 |
 v
Incus
```

---

# Terraform

OpenVCP is intended to support Infrastructure as Code through Terraform.

The intended architecture is:

```text
Terraform
    |
    v
OpenVCP API
    |
    v
OpenVCP Manager
    |
    v
OpenVCP Agent
    |
    v
Incus
```

Terraform should use the same platform API exposed to other OpenVCP clients.

---

# Database

OpenVCP uses its own PostgreSQL database.

```text
OpenVCP
    |
    v
PostgreSQL
```

The OpenVCP database is independent of the internal database mechanisms used by Incus.

Database schema management is handled through Flyway.

---

# Appliance Architecture

The OpenVCP appliance is designed as a modular deployment.

A host may contain:

```text
openvcp
openvdc
openvp
openvcp-manager
openvcp-ui
openvcp-api
openvcp-db
openvcp-terraform
openvcp-appliance
openvcp-observability
openvcp-docs
```

These components are deployed as separate services/workloads where appropriate.

The OpenVCP Agent remains on the host.

The architecture intentionally avoids a single shared all-in-one container containing the entire platform.

---

# Multi-Tenancy

OpenVCP is designed to support multi-tenant infrastructure.

The conceptual model is:

```text
Tenant
|
+-- Project
|   |
|   +-- Workloads
|   +-- Networks
|   +-- Storage
|   +-- Resources
|
+-- Project
|
+-- Project
```

This model is intended to support:

* isolation;
* quotas;
* resource allocation;
* RBAC;
* self-service;
* future chargeback/billing capabilities.

---

# Resource Hierarchy

The platform follows a logical hierarchy similar to:

```text
Zone
|
+-- Cluster
    |
    +-- Host
        |
        +-- Incus
            |
            +-- Containers
            +-- Networks
            +-- Storage
```

Higher-level resources can be associated with:

```text
Tenant
|
+-- Project
    |
    +-- Virtual Data Center
        |
        +-- Workloads
```

The exact resource model is evolving as the platform implementation progresses.

---

# Security

Security is a core architectural concern.

The platform is intended to provide:

* authentication;
* authorization;
* role-based access control;
* tenant isolation;
* project isolation;
* secure API access;
* secure communication between components;
* least-privilege service access.

Internal platform services should not be unnecessarily exposed to external networks.

---

# Development Philosophy

OpenVCP follows a few strict development rules.

## No Fake Features

A button that appears to work but does nothing is considered a defect.

## No Fake Metrics

Capacity, utilization, health, and status values must come from real infrastructure.

## No Silent Fallbacks

If an operation cannot be performed, the platform should expose the actual failure.

## No Hidden Mock State

The UI must not maintain an artificial infrastructure state independent from the backend.

## Backend Before UI Abstraction

Platform capabilities should be implemented in the backend and API before becoming first-class UI functionality.

---

# Technology Stack

| Component                       | Technology      |
| ------------------------------- | --------------- |
| Host OS                         | Rocky Linux     |
| Container/Virtualization Engine | Incus           |
| Backend                         | Spring Boot     |
| ORM                             | JPA / Hibernate |
| Database                        | PostgreSQL      |
| Connection Pool                 | HikariCP        |
| Database Migration              | Flyway          |
| Frontend                        | React           |
| Frontend Language               | TypeScript      |
| CLI                             | Go              |
| IaC                             | Terraform       |
| Local Storage                   | ZFS             |
| Shared Storage                  | NFS             |
| Distributed Storage             | Ceph            |
| Metrics                         | Prometheus      |
| Dashboards                      | Grafana         |

---

# Repository Structure

The repository is expected to evolve toward a structure similar to:

```text
openvcp/
|
+-- backend/
|   +-- manager/
|   +-- api/
|   +-- agent/
|
+-- frontend/
|   +-- ui/
|
+-- cli/
|   +-- ovc/
|
+-- terraform/
|
+-- appliance/
|
+-- observability/
|
+-- docs/
|
+-- scripts/
|
+-- deploy/
|
+-- tests/
|
+-- README.md
```

The exact repository layout may change as implementation progresses.

---

# Development Phases

OpenVCP is being developed incrementally.

## Phase 1 — Foundation

Initial objectives:

* Host integration
* Incus integration
* OpenVCP Agent
* PostgreSQL
* Spring Boot backend
* OpenVCP API
* React UI
* Basic workload management
* Basic infrastructure management
* Initial storage integration
* Initial networking integration
* Basic tasks and events

## Phase 2 — Platform Expansion

Planned areas include:

* Advanced workload management
* Container groups
* Applications
* Templates
* Images
* Snapshots
* Clusters
* Zones
* VDCs
* Projects
* Tenant management
* Advanced networking
* Storage management
* Observability
* RBAC
* Terraform
* CLI expansion
* Self-service capabilities

## Future Development

Potential future areas include:

* Advanced scheduling
* High availability
* Distributed workload orchestration
* Advanced resource policies
* Capacity management
* Billing and chargeback
* Advanced automation
* External integrations

Features will only be considered complete when they are backed by real implementation.

---

# Current Status

OpenVCP is an active development project.

**As of commit 5660cbb (Sep 2026): 11/15 checklist items from `ajuste_fino.md` are implemented with real infrastructure (no mock data).**

| Domain | Item | Status | Details |
|--------|------|--------|---------|
| **Infrastructure** | Hosts Config/Register | ✅ | PUT /hosts/{id}, Register Host functional |
| | Zones/Clusters CRUD | ✅ | Create/edit/list/delete |
| **Storage** | NFS/ZFS pools | ✅ | Create/config/delete/validate via API |
| | CEPH | ⚠️ Blocked | No upstream EL10 packages (repo empty) |
| **Networks** | OVS L2/L3 create | ✅ | DHCP/DNS/Gateway/NAT; `managed:true` |
| **Workloads** | Console new tab | ✅ | `window.open()` on Console action |
| **Resources** | VDC quotas | ✅ | CRUD + CPU/Mem/Storage quotas + usage recalc |
| | Tenant per VDC | ✅ | TenantEntity + API + externalId |
| **Operations** | Tasks Statistics | ✅ | `/tasks/statistics` real Postgres aggregations |
| **Observability** | Logs/Events/Alerts | ✅ PARTIAL | Real logs/events (Postgres), alerts computed from VictoriaMetrics |
| | Host/LXC metrics | ✅ | Agent scrape → VictoriaMetrics (openvcp_host_*, openvcp_instance_*) |
| **Administration** | Users edit/toggle/groups | ✅ | UserGroup CRUD, toggle enabled, edit modal |
| | Change Password | ✅ | `/api/v1/auth/change-password` validates current + new |
| | API Keys | ✅ | Real JWT `ovk_<jwt>`, SHA-256 hash, fingerprint |
| | Integrations PBS | ✅ | PBS-specific: server, user, datastore, fingerprint |

**Infrastructure Fixes Applied:**
- **Incus v7.4 stable** — Resolved dual-daemon conflict (v6.23 disabled); v7.4 `Type=simple` stable at `10.124.0.1:8445`
- **otepcol** — Scrapes agent at `10.124.0.1:9100` (host metrics) + `localhost:9100` (node_exporter)
- **Agent** — `PoolUsageBytes` uses `GetStoragePoolResources` (real used/total)
- **Alerts (Go)** — 5 real rules: instance_down, mem>85%, cpu>85%, host_load>85%, storage>85% + info

**Database Migrations Applied:**
- V12: user_group + user_group_member
- V13: vdc usage tracking (cpu_cores_used, memory_bytes_used, storage_bytes_used)
- V14: tenant table with external_id + vdc FK
- V15: PBS fields on integration (pbs_server, pbs_user, pbs_datastore, pbs_fingerprint)

---

### Pending (4 items)

| Item | Description | Blocking |
|------|-------------|----------|
| VDC complete | Per-VDC Networks/Firewalls/VMs/LXCs | Requires Incus projects for isolation |
| Storage CEPH | Complete CEPH storage | No upstream EL10 packages |
| Observability complete | Protection/Backup/DR section | New UI section + PBS backup integration |
| Admin complete | Organizations/Projects | Multi-tenancy hierarchy |

---

### Architecture Status

The architecture, domain model, infrastructure model, frontend navigation, API design, storage model, and operational model are implemented for the completed items above. The remaining items are tracked in the roadmap below.

---

# Project Direction

The long-term direction of OpenVCP is to provide a complete container infrastructure platform built around Incus.

The intended model is:

```text
                    OpenVCP
                       |
        +--------------+--------------+
        |              |              |
    Infrastructure  Workloads      Resources
        |              |              |
     Hosts          Containers       VDC
     Clusters       Applications     Projects
     Zones          Images           Tenants
     Storage        Templates
     Network        Snapshots
        |
        +-------------------------------+
                                        |
                                  Operations
                                        |
                                  Observability
                                        |
                                        v
                                      Incus
```

OpenVCP is not intended to replace Incus.

It is intended to make Incus part of a larger, structured, enterprise-oriented infrastructure platform.

---

# License

License information will be defined as the project reaches its initial public release.

---

# Contributing

Contributions are welcome as the project matures.

Before submitting changes, contributors should consider the following principles:

1. Do not introduce fake infrastructure data.
2. Do not add UI functionality without a real backend operation.
3. Do not bypass the OpenVCP API with client-specific infrastructure logic.
4. Keep infrastructure concerns separated from workload concerns.
5. Preserve the distinction between infrastructure, resources, operations, and observability.
6. Prefer explicit errors over silent failures.
7. Document architectural changes.
8. Add tests for new functionality where applicable.

---

# Roadmap

The project roadmap is maintained in the repository documentation.

Major roadmap areas include:

```text
[ ] Core platform
[ ] OpenVCP Agent
[ ] Incus integration
[ ] API
[ ] Backend
[ ] Web UI
[ ] CLI
[ ] Storage
[ ] Networking
[ ] Workloads
[ ] Projects
[ ] Tenants
[ ] VDC
[ ] Tasks
[ ] Events
[ ] Observability
[ ] RBAC
[ ] Terraform
[ ] High Availability
[ ] Distributed Infrastructure
```

Items are intentionally tracked independently from the architectural vision.

---

# Why OpenVCP?

Incus provides an excellent foundation for Linux containers and system virtualization.

OpenVCP builds on that foundation by providing the missing platform layer:

```text
Incus
  +
Infrastructure Management
  +
API
  +
Web UI
  +
CLI
  +
Terraform
  +
Multi-Tenancy
  +
Resource Management
  +
Operations
  +
Observability
  =
OpenVCP
```

The goal is to create an open, transparent, automation-friendly container infrastructure platform where the platform state reflects the infrastructure that actually exists.

---

## OpenVCP

**Open Virtual Container Platform**

Built on Incus.

Designed for real infrastructure.

