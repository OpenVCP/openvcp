# OpenVCP

Open Virtual Compute Platform is a Brazilian open source appliance ecosystem for compute, networking, cloud management and data protection.

Every appliance is based on Alpine Linux x86_64 and uses the native `ovc` command line. The platform is designed to run without a mandatory central controller, without Corosync and without systemd.

![OpenVCP](img/openvcp-banner.png)

## Ecosystem

```text
OpenVCP ecosystem
|
+-- OpenVCP
|   Compute appliance
|   KVM and LXC workloads
|   Native high availability and failover
|   Storage and host management
|
+-- OpenVNP
|   Software defined networking appliance
|   Virtual networks, overlays and security policies
|   Distributed network services
|
+-- OpenCCP
|   Cloud computing appliance
|   Multi tenancy, VDCs, quotas and service catalog
|   Cloud and infrastructure orchestration
|
+-- OpenDPP
|   Open Data Protection Platform appliance
|   Backup, verification, replication and disaster recovery
|   Immutable storage and recovery workflows
|
+-- OVC
    Native command line shared by the appliances
```

## OpenVCP appliance

OpenVCP is the compute appliance, equivalent in scope to a bare metal virtualization platform. Each node can host virtual machines and system containers directly on Linux.

The compute appliance provides:

- KVM and QEMU virtual machines
- Native LXC containers through liblxc
- Rust virtualization Engine
- Go control plane and API
- Local storage drivers
- Linux bridge, veth, TAP, VLAN and nftables integration
- Workload metrics from cgroups, procfs, sysfs, QMP and netlink
- Native console access
- Alpine Linux, musl libc, OpenRC and APK

## Native high availability

OpenVCP does not use a mandatory vCenter equivalent and does not use Corosync.

High availability is implemented as a native distributed capability of the OpenVCP nodes. Nodes exchange authenticated heartbeats, resource inventory and workload state. The node with the best placement score can become the active coordinator for a workload according to current load and policy.

The design includes:

- Node identity and authenticated membership
- Heartbeats and failure detection
- Resource aware workload placement
- Leader selection based on current node state
- Workload reconciliation
- Native failover and recovery
- Fencing and split brain protection as required by the deployment profile
- Persistent tasks and idempotent operations

Automatic failover is only considered available after failure tests have been executed on the target topology. A single node cannot provide node failure protection.

## OpenVNP

OpenVNP is the software defined networking appliance for the OpenVCP ecosystem. It provides network services above Linux networking primitives and is designed as the native software network layer for OpenVCP, OpenCCP and OpenDPP.

The planned capabilities include:

- Virtual networks and tenant isolation
- Linux bridge and veth integration
- VLAN and overlay networks
- IP address management
- DHCP and DNS services
- NAT and firewall policies
- Distributed network state
- Network security policies
- Workload network attachment
- Integration with disaster recovery network mappings

## OpenCCP

OpenCCP is the cloud computing appliance. It provides the service and tenancy layer above OpenVCP compute and OpenVNP networking.

The planned capabilities include:

- Organizations and tenants
- Virtual datacenters
- Resource quotas
- Service catalog
- Cloud orchestration
- Usage metering
- Policy based placement
- BaaS and DRaaS integration
- OpenVCP, OpenVNP and OpenDPP lifecycle coordination

## OpenDPP

OpenDPP is the Open Data Protection Platform appliance for backup and disaster recovery. It integrates with OpenVCP through native plugins and has its own storage, control and recovery domains.

The planned capabilities include:

- VM and LXC backup
- Full and incremental backup
- Content addressed storage
- Deduplication and compression
- Encryption and key rotation
- Integrity verification
- Immutable retention
- Replication between appliances
- Recovery points and restore plans
- Granular and complete restore
- Disaster recovery failover and failback
- Recovery tests with measured RPO and RTO

OpenVCP remains functional without OpenDPP. OpenDPP can protect multiple OpenVCP appliances.

## Shared platform foundation

All appliances use the same base principles:

- Alpine Linux x86_64
- musl libc
- OpenRC
- APK packages
- Linux namespaces and cgroups v2
- Rust for privileged and data plane operations
- Go for control, API and orchestration services
- React and TypeScript for web consoles
- PostgreSQL for durable metadata
- REST and OpenAPI for public contracts
- gRPC and Protobuf for internal communication
- TLS 1.3 and mTLS for node communication
- OpenTelemetry, Prometheus and VictoriaMetrics integration
- Signed artifacts and reproducible builds

## Complete technology stack

| Layer | OpenVCP implementation |
| --- | --- |
| Base operating system | Alpine Linux x86_64, musl libc, OpenRC and APK |
| Kernel and boot | Linux LTS profile, UEFI, GRUB, initramfs and signed boot assets |
| Virtual machines | KVM, QEMU, QMP and VirtIO |
| System containers | liblxc, Linux namespaces, user namespaces and cgroups v2 |
| Data plane | Rust Engine for VMM, LXC, storage, network and security operations |
| Control plane | Go Manager, API, scheduler, reconciliation, inventory and RBAC |
| Host agent | Go native agent with procfs, sysfs, cgroups, netlink and QMP metrics |
| Storage | Directory Storage first, followed by capability based SDS drivers |
| Network | Linux bridge, veth, TAP, VLAN, netlink, nftables, IPAM, NAT, DHCP and DNS |
| API contracts | REST, OpenAPI, gRPC and Protobuf |
| Security | TLS 1.3, mTLS, signed tokens, RBAC, audit and least privilege |
| Persistence | PostgreSQL migrations and durable task and event records |
| Web console | React, TypeScript, Ant Design and Mineral Iris design tokens |
| Native administration | `ovc` inside the appliance and OVSH for the administrative shell |
| Observability | OpenTelemetry, Prometheus, VictoriaMetrics, Grafana, structured logs and audit |
| Delivery | GitHub Actions, Alpine validation, SBOM, checksums and signed artifacts |

Only capabilities with real backend support and reproducible tests may be
shown as available by the UI, OVC or API.

## OVC command line

`ovc` is the native command line of the appliance ecosystem. It is intended to run inside OpenVCP, OpenVNP, OpenCCP and OpenDPP appliances.

Examples:

```sh
ovc sys health
ovc sys preflight
ovc mc list
ovc mc create
ovc ct list
ovc ct create
ovc net list
ovc bk job list
ovc bk restore plan
ovc cloud tenant list
ovc tui
```

The command line is not a general purpose Windows client. It is an internal native appliance tool and may be used by automation through authenticated API contracts.

## Architecture

![OpenVCP architecture](img/arq-openvcp.png)

```text
OVC, Web Console and integrations
                |
        Go Control Plane
        API, auth, scheduler,
        inventory and reconciliation
                |
        Rust Data Plane Engine
        LXC, KVM, storage, network,
        security and host operations
                |
        Alpine Linux kernel
        cgroups, namespaces, KVM,
        liblxc, netlink and nftables
```

## Repository layout

```text
openvcp/
├── engine/                 Rust data plane
├── control-plane/          Go manager, API, auth and scheduler
├── api/                    OpenAPI and Protobuf contracts
├── agent/                  Native host agent
├── frontend/               React and TypeScript console
├── cli/                    OVC source and contracts
├── os/                     Alpine appliance, kernel and OpenRC
├── migrations/             PostgreSQL schema migrations
├── observability/          Telemetry services and dashboards
├── disaster_recovery/      Recovery and resilience definitions
├── integration/            Integration tests
├── tests/                  Unit, integration and appliance tests
└── docs/                   Architecture and operational documentation
```

## Development status

The native Go and Rust foundation is active. The Java source tree has been removed from the main repository and the default build no longer uses Maven or Spring Boot.

Current engineering priorities:

1. Validate KVM and liblxc workloads on Alpine nodes
2. Complete native HA and failover tests
3. Implement OpenVNP network services
4. Integrate OpenDPP backup and recovery plugins
5. Evolve OpenCCP tenancy and cloud workflows
6. Produce the signed OpenVCP appliance image

Features are only marked as available after reproducible tests with real infrastructure. Interfaces must show unknown or unavailable states when a capability is not present.

## Build and test

Requirements:

- Alpine Linux x86_64 for appliance validation
- Go 1.22 or newer
- Rust stable
- PostgreSQL
- KVM for virtual machine tests
- liblxc headers and runtime for LXC tests
- Node.js 22 and pnpm for the console

```sh
make build
make test

cd control-plane
go test ./...

cd ..
cargo fmt --all
cargo test -p openvcp-engine
```

Privileged tests must run in an authorized lab with KVM, liblxc, namespaces, cgroups v2 and nftables enabled.

## Security

OpenVCP follows a least privilege model. Privileged operations are isolated in the Rust Engine and exposed through validated contracts. Node communication uses mTLS, API sessions use signed tokens, and critical operations are audited.

Do not commit private keys, certificates, passwords, tokens or production data.

## Related repositories

- [OVC](https://github.com/OpenVCP/ovc)
- [OpenDPP](https://github.com/OpenVCP/opendpp)
- [OpenVNP](https://github.com/OpenVCP/openvnp)
- [OpenCCP](https://github.com/OpenVCP/openccp)
- [Terraform provider](https://github.com/OpenVCP/provider-openvcp)

## License

See [LICENSE](LICENSE).
