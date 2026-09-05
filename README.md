# OpenVCP

**Open Virtual Compute Platform**

Enterprise infrastructure management platform built around Incus for managing virtual machines, containers, clusters, networking, storage and infrastructure resources.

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

## Architecture

```
┌──────────────────────┐
│     OpenVCP UI       │  React + TypeScript
└──────────┬───────────┘
           │
    HTTPS / WebSocket
           │
┌──────────▼───────────┐
│  OpenVCP Manager     │  Spring Boot
│  API / RBAC / Auth   │
│  Inventory / Scheduler│
│  Cluster / Storage   │
│  Network / Tasks     │
└──────────┬────────────┘
           │
      Internal API
           │
┌──────────▼───────────┐
│  OpenVCP Agent       │
│  Host management     │
│  Incus integration   │
│  Network / Storage   │
│  Metrics             │
└──────────┬────────────┘
           │
       Incus API
           │
┌──────────▼───────────┐
│       Incus          │
│  Containers + VMs    │
└──────────┬────────────┘
           │
┌──────────▼───────────┐
│  Linux / Kernel      │
│  LXC + QEMU/KVM      │
└───────────────────────┘
```

## Quick Start

```bash
# Prerequisites
# - Linux (Rocky Linux 10+, Ubuntu 24.04+, Debian 12+)
# - Git, Java 21+, Node.js 22+, Go 1.22+
# - Incus installed on target hosts

# Clone
git clone https://github.com/rsdenck/openvcp.git
cd openvcp

# Build
make build

# Test
make test
```

## Documentation

- [Architecture](docs/01-architecture/architecture.md)
- [API Reference](docs/13-api/rest.md)
- [Frontend](docs/09-frontend/react.md)
- [Agent](docs/10-agent/agent.md)
- [GitOps](docs/18-roadmap/roadmap.md)

## License

Apache 2.0 — see [LICENSE](LICENSE)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## Security

See [SECURITY.md](SECURITY.md)