# ADR 0001: Incus as Virtualization Engine

## Status
Accepted

## Context
OpenVCP needs a virtualization engine to manage VMs and containers. Options considered:
- **Incus** (fork of LXD, actively maintained, Go-based, REST API, clustering, projects)
- **LXD** (original, now Canonical-focused, similar features)
- **libvirt + QEMU/KVM** (lower-level, more complex, no built-in clustering)
- **Proxmox VE** (complete platform, but not embeddable, AGPL)
- **oVirt** (heavy, Java-based, declining)
- **OpenStack** (too heavy, complex)
- **Kubernetes + KubeVirt** (application orchestration, not infrastructure management)

## Decision
Use **Incus** as the virtualization engine.

## Rationale
- **Single binary** manages both VMs (QEMU/KVM) and Containers (LXC)
- **REST API** with Go client library — easy integration
- **Projects** provide native multi-tenancy at engine level
- **Clustering** built-in for HA
- **Active development** (fork of LXD, community-driven)
- **License** (Apache 2.0 / BSD-3) — permissive
- **No vendor lock-in** — standard Linux technologies
- **OpenVCP Agent** can be a thin Go wrapper around Incus client

## Consequences
- **Positive**: Unified API for VMs and containers, built-in clustering/projects, Go ecosystem alignment
- **Negative**: Relatively new fork (community size smaller than LXD), some enterprise features may lag
- **Migration**: If Incus becomes unsuitable, abstract behind OpenVCP Agent interface

## Implementation
- Agent uses `github.com/lxc/incus/v6/client` for all operations
- Manager communicates with Agent via gRPC, Agent translates to Incus API
- Incus projects map 1:1 to OpenVCP Projects for tenant isolation
- Incus clustering used for Agent HA