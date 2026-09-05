# Architecture Principles

## 1. Real Over Mock
**Never** ship mock, fake, or simulated behavior in production code paths. All data must come from real sources (Incus API, PostgreSQL, Prometheus, etc.). See [inicio.md](../../inicio.md).

## 2. GitOps as Architecture
Git is the source of truth. All configuration, infrastructure, and desired state live in Git. Continuous reconciliation converges actual → desired.

## 3. Control Plane / Data Plane Separation
- **Control Plane** (Manager): Stateless, horizontally scalable, manages intent
- **Data Plane** (Agent + Incus): Executes operations, reports state
- Communication via gRPC with mTLS

## 4. Declarative APIs
APIs express *what* not *how*. Clients declare desired state; system determines execution path.

## 5. Async by Default
Long-running operations return `202 Accepted` with Task ID. Progress via WebSocket/polling. No blocking HTTP calls > 30s.

## 6. Multi-Tenancy First
Every object belongs to a tenant/project. RBAC enforced at API layer. No global-admin bypass in data plane.

## 7. Observability Built-In
Metrics, logs, traces, events emitted by default. No "add monitoring later."

## 8. Failure Domain Awareness
Architecture explicitly models zones, hosts, clusters. Scheduler respects failure domains.

## 9. Immutable Events
Events are append-only. Audit trail is tamper-evident. No event deletion.

## 10. Upgradability
- Control plane: Rolling updates, backward-compatible API
- Data plane: Agent self-update, Incus live migration
- Database: Migration scripts, backward compatibility

## 11. Vendor Neutrality
- No cloud-provider specific code in core
- Storage: CSI-compatible abstraction
- Network: CNI-compatible abstraction
- Runtime: CRI-compatible (Incus implements)

## 12. Security by Default
- mTLS everywhere (Manager↔Agent, Manager↔DB, Agent↔Incus)
- No default passwords
- Least privilege RBAC
- Secrets never in Git

## 13. Operational Simplicity
- Single binary for Agent
- Appliance ISO for Manager
- Clear runbooks for common operations
- Self-diagnostics via health endpoints

## 14. Extensibility
- Plugin points for storage, network, auth
- Webhook system for external integrations
- Terraform provider as first-class consumer
- SDK generation from OpenAPI