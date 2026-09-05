# OpenVCP Vision

## Purpose

OpenVCP (Open Virtual Compute Platform) is an enterprise-grade infrastructure management platform that provides a unified control plane for virtualization infrastructure built on Incus.

## Vision Statement

> **To become the standard open-source platform for managing virtualized infrastructure at scale — combining the operational simplicity of cloud providers with the control and flexibility of on-premises infrastructure.**

## Core Principles

1. **Infrastructure as Code** — Everything declarative, versioned, auditable
2. **Real over Mock** — No fake data, no simulations in production paths
3. **Open Standards** — OpenAPI, CNCF projects, Linux-native
4. **Operational Excellence** — Built for 24/7 operations, not demos
5. **Multi-tenancy by Design** — Tenants, projects, quotas, RBAC from day one

## Target Users

- **Platform Engineers** — Building internal cloud platforms
- **Infrastructure Operators** — Managing VMs, containers, clusters
- **DevOps Teams** — Self-service infrastructure via API/CLI/Terraform
- **Service Providers** — Multi-tenant hosting with isolation

## Scope

### In Scope
- Virtual machine lifecycle (create, start, stop, migrate, snapshot, clone)
- Container lifecycle (create, start, stop, exec, logs)
- Cluster management (join, leave, HA, fencing)
- Storage orchestration (local, Ceph, ZFS, backups)
- Network orchestration (bridges, VLANs, VXLAN, OVN, IPAM)
- Multi-tenancy (tenants, projects, quotas, RBAC)
- GitOps-driven desired state reconciliation
- Observability (metrics, logs, traces, alerts)
- Automation (CLI, Terraform, Webhooks, SDK)

### Out of Scope
- Application orchestration (Kubernetes, Nomad) — integrate, don't replace
- CI/CD pipelines — integrate with Jenkins, GitLab CI, GitHub Actions
- Configuration management (Ansible, Chef) — integrate via agent
- Service mesh — integrate with Istio, Linkerd
- Cloud provider management — focus on on-prem/edge

## Success Metrics

- Sub-second API response times for 95th percentile
- < 5 minutes to provision a VM from template
- 99.9% control plane availability
- Zero data loss in HA scenarios
- Sub-minute failover for HA clusters