# ADR 0005: Cluster Architecture

## Status
Accepted

## Context
OpenVCP must support clustered deployments for HA and scale. Options:
- **Manager Cluster** (3+ nodes, shared PostgreSQL, Redis, leader election)
- **Single Manager** (simpler, no HA)
- **Active-Passive** (failover, but wasted resources)
- **Global Manager + Regional Managers** (federation, complex)

## Decision
**Manager Cluster (3+ nodes)** with shared PostgreSQL (Patroni) and Redis (Sentinel/Cluster). Leader election via PostgreSQL advisory locks.

## Rationale
- **No single point of failure** — control plane survives node loss
- **Horizontal scaling** — read traffic distributed, write via leader
- **Standard patterns** — Patroni for PostgreSQL HA, Redis Sentinel/Cluster
- **Kubernetes-ready** — same patterns apply if deployed on K8s

## Consequences
- **Positive**: HA, scalability, standard operations
- **Negative**: Operational complexity (quorum, split-brain prevention), requires 3+ nodes
- **Mitigation**: Appliance handles clustering automatically, clear runbooks

## Implementation
- **PostgreSQL**: Patroni with etcd/Consul for coordination, synchronous replication
- **Redis**: Sentinel (3+ sentinels) or Cluster mode (6+ nodes)
- **Leader Election**: PostgreSQL advisory locks (`pg_try_advisory_xact_lock`)
- **Agent Registration**: Agents connect to any Manager node, Manager cluster routes to leader
- **Fencing**: STONITH via IPMI/Redfish/PDU for split-brain prevention