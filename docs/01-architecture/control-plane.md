# Control Plane Architecture

## OpenVCP Manager (Spring Boot)

### Module Structure
```
backend/openvcp-manager/
├── openvcp-api-gateway/          # REST controllers, WebSocket, OpenAPI
├── openvcp-auth/                 # Authentication, JWT, OIDC, LDAP
├── openvcp-rbac/                 # Authorization, roles, permissions
├── openvcp-inventory/            # Inventory aggregation service
├── openvcp-scheduler/            # Placement, resource accounting
├── openvcp-cluster/              # Cluster management, HA, fencing
├── openvcp-storage/              # Storage orchestration
├── openvcp-network/              # Network orchestration, IPAM, OVN
├── openvcp-tasks/                # Async task framework
├── openvcp-events/               # Event store, audit, notifications
├── openvcp-reconciler/           # Desired state reconciliation
├── openvcp-common/               # Shared utilities, exceptions, DTOs
└── openvcp-integration-tests/    # Testcontainers-based integration tests
```

### Technology Stack
- **Java**: 21 LTS
- **Framework**: Spring Boot 3.2+
- **Build**: Maven (wrapper)
- **Database**: PostgreSQL 16+ (JDBC, Flyway migrations)
- **Cache**: Redis 7+ (Lettuce, Redisson for locks)
- **Messaging**: In-DB task queue (future: Kafka)
- **gRPC**: Spring Boot gRPC (net.devh:grpc-server-spring-boot-starter)
- **Security**: Spring Security 6, OAuth2 Resource Server, mTLS
- **Observability**: Micrometer (Prometheus), OpenTelemetry, Logback
- **Testing**: JUnit 5, Testcontainers, MockMvc, RestAssured
- **API Docs**: SpringDoc OpenAPI 3 (Swagger UI)
- **Validation**: Jakarta Bean Validation

### API Design

#### REST Conventions
- Resource-oriented URLs: `/api/v1/tenants/{tenant}/projects/{project}/instances`
- Plural nouns, kebab-case: `virtual-machines`, `storage-pools`
- Standard HTTP methods: GET, POST, PUT, PATCH, DELETE
- Filtering: `?filter=field:value&filter=field:in:a,b`
- Pagination: `?page=0&size=50&sort=name,asc`
- Field selection: `?fields=id,name,status`

#### Response Envelope
```json
{
  "data": {},
  "meta": {
    "page": 0,
    "size": 50,
    "total": 123,
    "links": {"first": "...", "prev": "...", "next": "...", "last": "..."}
  }
}
```

#### Error Format (RFC 7807)
```json
{
  "type": "https://openvcp.org/errors/validation-failed",
  "title": "Validation Failed",
  "status": 400,
  "detail": "Invalid request payload",
  "instance": "/api/v1/instances",
  "errors": [
    {"field": "name", "code": "not-blank", "message": "Name is required"}
  ]
}
```

#### Async Operations
```
POST /api/v1/instances → 202 Accepted
{
  "taskId": "task-abc123",
  "status": "PENDING",
  "_links": {"self": "/api/v1/tasks/task-abc123"}
}
```
Progress via:
- `GET /api/v1/tasks/{taskId}` (polling)
- `WS /api/v1/tasks/{taskId}/stream` (WebSocket)

### Authentication & Authorization

#### Authentication
- **JWT** (HS256/RS256) — stateless, short-lived (15m access, 7d refresh)
- **OIDC** — Keycloak, Auth0, Azure AD, Okta, generic
- **LDAP/AD** — Bind authentication, group sync
- **Local** — bcrypt password hash (fallback)
- **mTLS** — Service-to-service (Manager↔Agent)

#### Authorization (RBAC)
- **Roles**: Global (admin, operator, viewer) + Tenant/Project scoped
- **Permissions**: Fine-grained (e.g., `instance:create`, `instance:console`, `network:manage`)
- **Policies**: JSON-based, attribute-based (ABAC) for complex rules
- **Evaluation**: At API gateway + service layer

### High Availability

#### Manager Cluster
- 3+ nodes for quorum
- Shared PostgreSQL (Patroni) + Redis (Sentinel/Cluster)
- Leader election via PostgreSQL advisory locks / etcd
- Stateless horizontal scaling behind load balancer

#### Fencing
- STONITH via IPMI/Redfish/PDU
- Agent-level fencing (Incus cluster eviction)

#### Upgrade Strategy
- Rolling updates (max-surge, max-unavailable)
- API versioning (v1, v2) with backward compatibility
- Database migrations: Flyway, backward-compatible

## OpenVCP Agent (Go)

### Package Structure
```
agent/openvcp-agent/
├── cmd/agent/                    # Main entry point
├── internal/
│   ├── host/                     # Host registration, heartbeat
│   ├── engine/                    # Engine client wrapper
│   ├── network/                  # Network management
│   ├── storage/                  # Storage management
│   ├── metrics/                  # Metrics collection
│   ├── tasks/                    # Task execution
│   ├── grpc/                     # gRPC server/client
│   └── config/                   # Configuration
├── pkg/
│   ├── engine/                    # Generated Engine Go client
│   └── proto/                    # Generated gRPC stubs
├── scripts/                      # Systemd, logrotate, install
└── Dockerfile / Containerfile
```

### Technology Stack
- **Go**: 1.22+
- **gRPC**: google.golang.org/grpc, grpc-go/health, grpc-go/reflection
- **mTLS**: crypto/tls, x509, auto-rotation via Manager CA
- **Engine Client**: github.com/lxc/incus/v6/client (or generated)
- **Metrics**: github.com/prometheus/client_golang
- **Logging**: github.com/rs/zerolog
- **Config**: github.com/spf13/viper (file, env, flags)
- **CLI**: github.com/spf13/cobra (for agent subcommands)
- **Testing**: testify, gomock, testcontainers-go

### Communication

#### Manager → Agent (gRPC)
```protobuf
service AgentService {
  // Instance lifecycle
  rpc CreateInstance(CreateInstanceRequest) returns (stream TaskProgress);
  rpc StartInstance(InstanceRequest) returns (stream TaskProgress);
  rpc StopInstance(InstanceRequest) returns (stream TaskProgress);
  rpc DeleteInstance(InstanceRequest) returns (stream TaskProgress);
  rpc GetInstance(InstanceRequest) returns (Instance);
  rpc ListInstances(InstanceListRequest) returns (stream Instance);
  
  // Console
  rpc GetConsole(ConsoleRequest) returns (stream ConsoleData);
  
  // Network
  rpc CreateNetwork(NetworkRequest) returns (Network);
  rpc DeleteNetwork(NetworkRequest) returns (Empty);
  
  // Storage
  rpc CreateVolume(VolumeRequest) returns (Volume);
  rpc SnapshotVolume(SnapshotRequest) returns (Volume);
  
  // Metrics
  rpc GetMetrics(MetricsRequest) returns (stream MetricPoint);
  
  // Host
  rpc RegisterHost(HostRegistration) returns (HostConfig);
  rpc Heartbeat(HeartbeatRequest) returns (HeartbeatResponse);
}
```

#### Agent → Incus
- Unix socket (local) or HTTPS with client certificate
- Operations: instances, images, profiles, networks, storage, projects, clustering

### Deployment
- **Binary**: Single static binary (CGO_ENABLED=0 for portability)
- **Package**: RPM, DEB, APK, tarball
- **Container**: Distroless / scratch base
- **Systemd**: `openvcp-agent.service`
- **Config**: `/etc/openvcp/agent.yaml` + `/etc/openvcp/agent.d/`
- **Logs**: journald + JSON file rotation
- **Auto-update**: Pull from Manager on version mismatch

## Database Schema Overview

See `docs/11-database/data-model.md` for complete ERD.

### Key Tables
- `tenants` — Top-level isolation
- `projects` — Logical grouping within tenant
- `users`, `roles`, `permissions`, `policies` — RBAC
- `clusters`, `hosts`, `resource_pools` — Infrastructure
- `instances` — VMs and Containers (polymorphic)
- `images`, `templates` — Workload definitions
- `networks`, `ip_pools`, `ip_allocations`, `security_groups` — Networking
- `storage_pools`, `volumes`, `snapshots`, `backups` — Storage
- `tasks`, `task_logs` — Async operations
- `events` — Immutable audit trail
- `alarms` — Active alerts
- `settings` — Global/tenant configuration

### Multi-Tenancy Strategy
- **Row-level security** (RLS) policies in PostgreSQL
- All queries scoped by `tenant_id` + `project_id`
- Application-level enforcement + database-level enforcement