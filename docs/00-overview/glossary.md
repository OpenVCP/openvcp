# OpenVCP Glossary

## A

**ADR** — Architecture Decision Record. Documented in `docs/01-architecture/adr/`.

**Agent** — OpenVCP Agent. Runs on each host, manages Incus, reports metrics.

**Appliance** — OpenVCP Appliance. Pre-installed OS + OpenVCP stack (ISO/VM image).

**API** — Application Programming Interface. OpenVCP exposes REST + WebSocket.

## B

**Backup** — Exported instance/volume for disaster recovery. Stored in storage pool or object store.

**Bridge** — Linux bridge. Connects instances to physical network.

**Bucket** — S3-compatible object storage (future).

## C

**Ceph** — Distributed storage backend for volumes.

**Cluster** — Group of hosts with shared resources and HA.

**Container** — LXC instance. OS-level virtualization.

**Control Plane** — OpenVCP Manager + PostgreSQL + Redis.

**CRD** — Custom Resource Definition (Kubernetes, for future integration).

## D

**Datacenter** — Top-level logical grouping (physical location).

**Desired State** — Configuration declared in Git/database.

**Drift** — Difference between desired and actual state.

## E

**Event** — Immutable operational record. Audit trail.

**External Secrets** — Kubernetes/operator for secret injection.

## G

**GitOps** — Git as source of truth, continuous reconciliation.

**gRPC** — High-performance RPC. Used for Manager↔Agent communication.

## H

**HA** — High Availability. Automatic failover, quorum, fencing.

**Host** — Physical server running Incus + OpenVCP Agent.

## I

**Incus** — Virtualization engine (fork of LXD). Manages VMs + Containers.

**Image** — Bootable artifact (VM disk image or Container rootfs).

**Instance** — Generic term for VM or Container.

**IPAM** — IP Address Management.

## L

**LXC** — Linux Containers. OS-level virtualization.

## M

**Manager** — OpenVCP Manager (Spring Boot). Control plane API.

**mTLS** — Mutual TLS. Service-to-service authentication.

## N

**Network** — Logical L2 segment (bridge, VLAN, VXLAN, OVN).

## O

**OpenVCP** — Open Virtual Compute Platform.

**OpenVP** — Open Virtualization Platform (workloads).

**OpenVDC** — Open Virtual Data Center (infrastructure).

**OVN** — Open Virtual Network. Distributed virtual switching.

## P

**Profile** — Incus profile. Device/config defaults for instances.

**Project** — Logical grouping within tenant.

## Q

**QEMU/KVM** — Full hardware virtualization for VMs.

**Quota** — Resource limits per tenant/project.

## R

**RBAC** — Role-Based Access Control.

**Reconciliation** — Converging desired → actual state.

**Resource Pool** — Aggregated CPU/Memory/Storage.

## S

**SBOM** — Software Bill of Materials.

**Security Group** — Stateful firewall rules for instances.

**Snapshot** — Point-in-time copy of instance/volume.

**Storage Pool** — Backend storage (dir, lvm, zfs, ceph, btrfs).

## T

**Task** — Long-running async operation.

**Tenant** — Isolated organization/unit.

**Terraform Provider** — Infrastructure as Code for OpenVCP.

## V

**VM** — Virtual Machine. QEMU/KVM instance.

**Volume** — Block/filesystem storage attached to instance.

**VXLAN** — Overlay network (RFC 7348).

## Z

**Zone** — Failure domain within datacenter.

**ZFS** — Advanced filesystem/volume manager for storage pools.