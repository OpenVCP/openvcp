# OpenVCP Goals

## Primary Goals

### 1. Unified Virtualization Management
Manage both VMs (QEMU/KVM) and Containers (LXC) through a single API and UI, leveraging Incus as the underlying engine.

### 2. GitOps-Native Operations
All infrastructure state declared in Git, with continuous reconciliation between desired and actual state.

### 3. Enterprise Multi-Tenancy
First-class support for tenants, projects, quotas, and RBAC with audit trails.

### 4. High Availability
Control plane and data plane HA with automatic failover, quorum-based clustering, and fencing.

### 5. Extensible Automation
CLI, Terraform Provider, Webhooks, and SDK for programmatic access.

## Secondary Goals

### 6. Operational Simplicity
- Single binary appliance installation
- Self-contained (bundled DB, message queue, monitoring)
- Clear upgrade/rollback procedures

### 7. Observability by Default
- Metrics (Prometheus), Logs (Loki), Traces (Tempo), Alerts (Alertmanager)
- Health checks and SLI/SLO dashboards

### 8. Security Hardened
- mTLS everywhere
- No default credentials
- Regular security scanning
- SBOM for every release

### 9. Vendor Neutral
- No lock-in to specific hardware
- Standard Linux + Incus
- Portable across x86_64 and ARM64

## Non-Goals

See [non-goals.md](non-goals.md)