# ADR 0002: Spring Boot as Control Plane

## Status
Accepted

## Context
OpenVCP Manager needs a robust, enterprise-grade framework for the control plane. Options:
- **Spring Boot 3.x** (Java 21, mature, enterprise ecosystem, Spring Security, Spring Data, Actuator)
- **Go** (lightweight, but less mature enterprise libraries for RBAC, OAuth2, JPA)
- **Node.js/TypeScript** (shared with frontend, but weaker typing for complex domain)
- **Python/FastAPI** (fast dev, but runtime performance, threading model)
- **Rust/Axum** (performance, but steep learning curve, smaller ecosystem)

## Decision
Use **Spring Boot 3.x with Java 21** for the control plane.

## Rationale
- **Enterprise standard** — widely used in production infrastructure platforms
- **Spring Security** — comprehensive OAuth2, OIDC, LDAP, JWT, RBAC support
- **Spring Data JPA** — mature ORM, Flyway migrations, PostgreSQL optimization
- **Actuator** — health, metrics, Prometheus built-in
- **OpenAPI/Swagger** — SpringDoc generates spec automatically
- **Multi-module Maven** — clean separation of concerns (auth, rbac, inventory, etc.)
- **Team familiarity** — Java/Spring skills widely available
- **Long-term support** — Java 21 LTS, Spring Boot 3.x lifecycle

## Consequences
- **Positive**: Rich ecosystem, enterprise patterns, strong typing, excellent tooling
- **Negative**: Higher memory footprint (~500MB base), slower startup (~10-15s), JVM tuning needed
- **Mitigation**: GraalVM native image for production (future), horizontal scaling

## Implementation
- Multi-module Maven project (common, database, api-gateway, auth, rbac, inventory, scheduler, cluster, storage, network, tasks, events, reconciler, integration-tests)
- PostgreSQL 16+ with Flyway migrations
- Redis 7+ for caching, locks, pub/sub
- gRPC for Manager↔Agent communication
- OpenTelemetry for tracing