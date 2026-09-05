# ADR 0004: GitOps Model

## Status
Accepted

## Context
OpenVCP must manage infrastructure state declaratively. Options:
- **Git as Source of Truth** (GitOps, Flux/ArgoCD patterns, declarative, auditable)
- **Database as Source of Truth** (traditional CMDB, imperative, drift-prone)
- **Hybrid** (Git for config, DB for runtime state)

## Decision
**Git is the Source of Truth** for all desired state. Continuous reconciliation converges actual → desired.

## Rationale
- **Auditability** — every change tracked in Git history
- **Reproducibility** — entire environment reconstructible from Git
- **Collaboration** — PR-based workflow for infrastructure changes
- **Rollback** — `git revert` / tag-based rollback
- **CI/CD Integration** — automated validation on push
- **Disaster Recovery** — Git + appliance ISO = full recovery

## Consequences
- **Positive**: Single source of truth, declarative, versioned, auditable
- **Negative**: Latency (Git → reconciliation → actual), eventual consistency
- **Mitigation**: Fast reconciliation loops (30s), immediate API for user actions, webhook triggers

## Implementation
- **Desired State** stored in Git (YAML/JSON) + mirrored in PostgreSQL for query performance
- **Reconciler** runs periodically (30s) + event-driven (on Git push, API change)
- **Drift Detection** — compare desired (Git/DB) vs actual (Agent/Incus)
- **Remediation** — create Tasks to converge, emit Events/Alarms
- **GitHub** as Git hosting, GitHub Actions for CI/CD