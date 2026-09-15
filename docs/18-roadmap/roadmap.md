# Roadmap

## Release Strategy

- **MVP (v0.1.0)**: Core control plane, basic VM/container lifecycle, single cluster
- **v1.0.0**: Production-ready, HA, multi-tenancy, GitOps, full API
- **v1.x**: Feature completion, stability, ecosystem
- **v2.0.0**: Federation, multi-site, advanced automation

## MVP (v0.1.0) — "Foundation"

**Target**: Q1 2025

### Must Have
- [ ] OpenVCP Manager (Spring Boot) with REST API
- [ ] OpenVCP Agent (Go) with Incus integration
- [ ] Basic VM lifecycle: create, start, stop, delete
- [ ] Basic Container lifecycle: create, start, stop, delete
- [ ] Single cluster management
- [ ] PostgreSQL persistence
- [ ] JWT authentication (local users)
- [ ] OpenAPI/Swagger documentation
- [ ] Appliance ISO builder
- [ ] Basic UI: dashboard, host list, instance list, create wizard

### Should Have
- [ ] WebSocket for real-time updates
- [ ] Task framework (async operations)
- [ ] Event logging
- [ ] Prometheus metrics export
- [ ] Health/readiness endpoints

### Nice to Have
- [ ] Basic RBAC (admin/operator/viewer)
- [ ] Image management (import, list, delete)
- [ ] Network: bridge only
- [ ] Storage: dir pool only

---

## v1.0.0 — "Production Ready"

**Target**: Q3 2025

### Multi-Tenancy & RBAC
- [ ] Tenants, Projects, Quotas
- [ ] Fine-grained RBAC (roles, permissions, policies)
- [ ] OIDC/LDAP authentication
- [ ] Audit logging

### High Availability
- [ ] Manager clustering (3+ nodes, Patroni PostgreSQL)
- [ ] Redis Sentinel/Cluster
- [ ] Agent HA (Incus clustering)
- [ ] Fencing (IPMI/Redfish/PDU)
- [ ] Automated failover

### Networking
- [ ] VLAN networks
- [ ] VXLAN overlay
- [ ] OVN integration (logical switches, routers, ACLs)
- [ ] IPAM (pools, allocations, DHCP)
- [ ] Security Groups (stateful firewall)

### Storage
- [ ] LVM/LVM-thin pools
- [ ] ZFS pools
- [ ] Ceph RBD pools
- [ ] Volume snapshots
- [ ] Volume backups (local + S3)
- [ ] Volume cloning

### GitOps
- [ ] Git repository as source of truth
- [ ] Desired state reconciliation engine
- [ ] Drift detection and alerting
- [ ] Flux/ArgoCD integration (optional)

### Automation
- [ ] OpenVCP CLI (Go) — `ovc` binary per ovc.md specification
  - [ ] Phase 1: root, version, config, host, instance, lxc, vm, exec, shell, image, network, storage, profile, snapshot
  - [ ] Phase 2: remote, project, task, event, system, OpenVCP API client
  - [ ] Phase 3: cluster, migration, backup, observability, GitOps, Terraform
- [ ] Terraform Provider (published to registry)
- [ ] Webhooks (instance events, task completion)
- [ ] Python/Go SDKs (generated from OpenAPI)

### Observability
- [ ] Grafana dashboards (pre-built)
- [ ] Loki log aggregation
- [ ] Alertmanager rules
- [ ] Distributed tracing (OpenTelemetry)
- [ ] SLI/SLO definitions

### Appliance
- [ ] Production-hardened ISO
- [ ] PXE/netboot support
- [ ] Automated upgrade/rollback
- [ ] Backup/restore procedure

---

## v1.1.0 — "Operations"

**Target**: Q4 2025

### Advanced Operations
- [ ] Live migration (VM)
- [ ] Cold migration (Container)
- [ ] Scheduled snapshots/backups
- [ ] Maintenance mode for hosts
- [ ] Rolling cluster upgrades
- [ ] Capacity planning reports

### Networking
- [ ] BGP for external connectivity
- [ ] Load balancer integration (OVN LB)
- [ ] DNS integration (CoreDNS/PowerDNS)
- [ ] Network policy visualization

### Storage
- [ ] Thin provisioning monitoring
- [ ] Storage tiering (SSD/HDD)
- [ ] Volume encryption (LUKS)
- [ ] CSI driver for Kubernetes integration

---

## v1.2.0 — "Automation"

**Target**: Q1 2026

### GitOps Maturity
- [ ] Full desired state in Git (clusters, networks, storage, workloads)
- [ ] PR-based workflow for infrastructure changes
- [ ] Automated testing of desired state (dry-run)
- [ ] Progressive delivery (canary, blue-green)

### Self-Service
- [ ] Project-scoped self-service portal
- [ ] Resource quotas with alerts
- [ ] Template catalog with versioning
- [ ] Cost allocation / showback

### Integration
- [ ] Ansible collection
- [ ] Kubernetes Cluster API provider
- [ ] Crossplane provider
- [ ] ServiceNow integration

---

## v2.0.0 — "Federation"

**Target**: 2026+

### Multi-Site
- [ ] Global Manager (federation control plane)
- [ ] Cross-site replication (async)
- [ ] Disaster recovery automation
- [ ] Geo-aware scheduling

### Advanced Features
- [ ] Bare metal provisioning (Ironic/Tinkerbell integration)
- [ ] GPU/vGPU scheduling
- [ ] Confidential VMs (SEV/SNP, TDX)
- [ ] Serverless container platform (Knative on OpenVCP)
- [ ] AI/ML workload optimization

---

## Current Status (Bootstrap)

This repository is at **pre-MVP bootstrap** phase:
- [x] Documentation structure defined
- [x] Architecture documented
- [x] GitOps principles defined
- [x] Repository initialized with base structure (85 files committed)
- [x] CI/CD pipelines (.github/workflows)
- [x] First code commits (Spring Boot, React UI, Go Agent/CLI/Terraform, scripts)
- [ ] PostgreSQL schema (Flyway migrations)
- [ ] Spring Boot REST API endpoints
- [ ] React UI consuming real API
- [ ] Go Agent with Incus integration
- [ ] ovc CLI binary
- [ ] First integration test

## Adjustments (2026-09-15)

### Template upload — rootfs-only archives
- [x] **Fix**: upload aborts with `Template must be a .tar.gz archive containing metadata.yaml` when the file has no `metadata.yaml` at its root.
- [ ] **Next**: relax the extension/format gate so Incus handles split-pair (`metadata.tar.xz` + `rootfs.squashfs`) and unified archives the user actually uploads (e.g. VyOS `rootfs.tar.gz`), instead of only unified-with-metadata tarballs.
- [ ] **Feedback**: show a progress bar / status during large-archive uploads so the user can tell the file is still being transferred (currently the button spins with no indication).

## Milestone Tracking

| Milestone | Target | Status |
|-----------|--------|--------|
| Repo bootstrap | Week 1 | 🔄 In Progress |
| Manager scaffold | Week 2 | ⏳ Pending |
| Agent scaffold | Week 3 | ⏳ Pending |
| UI scaffold | Week 4 | ⏳ Pending |
| First integration test | Week 5 | ⏳ Pending |
| MVP Alpha | Month 2 | ⏳ Pending |
| MVP Beta | Month 3 | ⏳ Pending |
| v1.0.0 GA | Month 6 | ⏳ Pending |

## Contributing to Roadmap

Roadmap is maintained in GitHub Projects. Issues and PRs should reference milestone labels.