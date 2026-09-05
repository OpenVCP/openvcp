# Spring Boot Architecture

## Project Structure
```
backend/openvcp-manager/
├── pom.xml                          # Parent POM
├── openvcp-common/                  # Shared utilities
├── openvcp-api-gateway/             # REST controllers, WebSocket, OpenAPI
├── openvcp-auth/                    # Authentication, JWT, OIDC
├── openvcp-rbac/                    # Authorization, roles, permissions
├── openvcp-inventory/               # Inventory aggregation
├── openvcp-scheduler/               # Placement, resource accounting
├── openvcp-cluster/                 # Cluster management, HA, fencing
├── openvcp-storage/                 # Storage orchestration
├── openvcp-network/                 # Network orchestration, IPAM, OVN
├── openvcp-tasks/                   # Async task framework
├── openvcp-events/                  # Event store, audit, notifications
├── openvcp-reconciler/              # Desired state reconciliation
├── openvcp-integration-tests/       # Testcontainers integration tests
└── openvcp-database/                # Flyway migrations, JPA entities
```

## Key Technologies
- **Java**: 21 LTS
- **Spring Boot**: 3.2+
- **Build**: Maven Wrapper
- **Database**: PostgreSQL 16+ (JPA/Hibernate, Flyway)
- **Cache**: Redis 7+ (Lettuce, Redisson)
- **gRPC**: Spring Boot gRPC (net.devh)
- **Security**: Spring Security 6, OAuth2 Resource Server
- **Observability**: Micrometer, OpenTelemetry, Logback
- **API Docs**: SpringDoc OpenAPI 3
- **Testing**: JUnit 5, Testcontainers, MockMvc

## Module Responsibilities

### openvcp-common
- Exception hierarchy (`OpenVcpException`, `ValidationException`, `NotFoundException`, `ConflictException`)
- DTOs, enums, constants
- Utility classes (pagination, filtering, sorting)
- Custom Jackson serializers
- Global exception handler (`@ControllerAdvice`)

### openvcp-api-gateway
- `@RestController` classes for all resources
- OpenAPI annotations (`@Operation`, `@Parameter`, `@ApiResponse`)
- WebSocket handlers (`@MessageMapping`, `@SendTo`)
- Request validation (`@Valid`, custom validators)
- API versioning (header/URL)

### openvcp-auth
- `SecurityConfig` — filter chain, JWT/OIDC/LDAP config
- `JwtTokenProvider` — token generation/validation
- `OidcConfig` — OIDC client registration
- `LdapConfig` — LDAP authentication provider
- `AuthenticationController` — `/login`, `/refresh`, `/logout`
- `UserDetailsService` — loads user from DB

### openvcp-rbac
- `PermissionEvaluator` — custom Spring Security permission evaluation
- `Role`, `Permission`, `Policy` entities
- `AuthorizationService` — `hasPermission(user, resource, action)`
- `TenantContextHolder` — current tenant/project thread-local
- AOP `@PreAuthorize` with SpEL expressions

### openvcp-inventory
- `InventoryService` — aggregated views (hosts, instances, networks, storage)
- `InventoryRepository` — custom queries, projections
- Scheduled sync from Agents (via gRPC)
- Cache invalidation on events

### openvcp-scheduler
- `PlacementStrategy` interface (spread, binpack, custom)
- `ResourceAccounting` — tracks allocated vs capacity
- `AffinityEngine` — hard/soft affinity/anti-affinity
- `SchedulerService` — `selectHost(instanceSpec)` returns host

### openvcp-cluster
- `ClusterService` — membership, leadership, health
- `FencingService` — STONITH (IPMI, Redfish, PDU)
- `QuorumService` — PostgreSQL advisory locks / etcd
- `LeaderElection` — `@Scheduled` heartbeat, leader tasks

### openvcp-storage
- `StoragePoolService` — CRUD, capacity, driver abstraction
- `VolumeService` — lifecycle, snapshots, backups, cloning
- `StorageDriver` SPI — `DirDriver`, `LvmDriver`, `ZfsDriver`, `CephDriver`
- `BackupService` — export, import, schedule, retention

### openvcp-network
- `NetworkService` — CRUD, IPAM allocation, security groups
- `OvnClient` — OVN NB DB operations (logical switches, routers, ACLs)
- `IpamService` — pools, allocations, reservations, DHCP options
- `SecurityGroupService` — rules, default deny, applied to instances

### openvcp-tasks
- `Task` entity — id, type, status, progress, input, output, error
- `TaskQueue` — DB-based (future: Kafka), priority, retries
- `TaskExecutor` — runs tasks, streams progress via WebSocket
- `TaskController` — REST endpoints for task management

### openvcp-events
- `Event` entity — immutable, append-only
- `EventStore` — write-once, indexed by correlation ID
- `EventPublisher` — Spring ApplicationEvent + WebSocket broadcast
- `AuditService` — compliance queries, retention

### openvcp-reconciler
- `DesiredStateRepository` — reads from Git (future) + DB
- `ActualStateCollector` — gathers from Agents/Incus
- `DriftDetector` — compares, produces `DriftReport`
- `ReconciliationEngine` — creates tasks to remediate drift
- Scheduled (`@Scheduled`) + event-driven (on config change)

## Database Design

### JPA Entities
- Base: `AbstractEntity` (id, createdAt, updatedAt, version)
- Multi-tenancy: `@TenantId` on all entities
- Soft delete: `@Where(clause = "deleted_at IS NULL")`
- Auditing: `@CreatedBy`, `@LastModifiedBy` (via Spring Data JPA Auditing)

### Migrations (Flyway)
```
src/main/resources/db/migration/
├── V1.0.0__initial_schema.sql
├── V1.0.1__add_indexes.sql
├── V1.1.0__add_network_ipam.sql
└── V1.2.0__add_storage_snapshots.sql
```

### Key Tables
```sql
-- Tenants
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  display_name VARCHAR(200),
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Projects (within tenant)
CREATE TABLE projects (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  name VARCHAR(100) NOT NULL,
  display_name VARCHAR(200),
  quota_id UUID REFERENCES quotas(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, name)
);

-- Instances (polymorphic: VM or Container)
CREATE TABLE instances (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  project_id UUID NOT NULL REFERENCES projects(id),
  cluster_id UUID NOT NULL REFERENCES clusters(id),
  host_id UUID REFERENCES hosts(id),
  name VARCHAR(200) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('virtual-machine', 'container')),
  status VARCHAR(30) NOT NULL,
  config JSONB DEFAULT '{}',
  resources JSONB DEFAULT '{}',  -- CPU, memory, disk
  openvcp_project VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
```

## Configuration

### application.yaml
```yaml
spring:
  application:
    name: openvcp-manager
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:5432/openvcp
    username: ${DB_USER:openvcp}
    password: ${DB_PASSWORD}
    hikari:
      maximum-pool-size: 20
  flyway:
    locations: classpath:db/migration
    baseline-on-migrate: true
  redis:
    host: ${REDIS_HOST:localhost}
    port: 6379
    password: ${REDIS_PASSWORD}
    ssl: true
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: ${OIDC_ISSUER_URI}
          jwk-set-uri: ${OIDC_JWKS_URI}

openvcp:
  manager:
    grpc:
      port: 9090
      tls:
        enabled: true
        cert-path: ${MANAGER_CERT_PATH:/etc/openvcp/certs/manager.pem}
        key-path: ${MANAGER_KEY_PATH:/etc/openvcp/certs/manager-key.pem}
        ca-path: ${MANAGER_CA_PATH:/etc/openvcp/certs/ca.pem}
    jwt:
      secret: ${JWT_SECRET}
      access-token-ttl: 15m
      refresh-token-ttl: 7d
    scheduler:
      default-strategy: spread
    reconciler:
      interval: 300s
      batch-size: 100
```

## Build & Test

```bash
# Build all modules
./mvnw clean package -DskipTests

# Run unit tests
./mvnw test

# Run integration tests (requires Docker)
./mvnw verify -Pintegration-tests

# Generate OpenAPI spec
./mvnw spring-boot:run -Dspring-boot.run.arguments=--springdoc.api-docs.enabled=true

# Docker image
./mvnw spring-boot:build-image -Dspring-boot.build-image.imageName=openvcp-manager:1.0.0
```

## Deployment

### Systemd Unit
```ini
# /etc/systemd/system/openvcp-manager.service
[Unit]
Description=OpenVCP Manager
After=network.target postgresql.service redis.service
Requires=postgresql.service redis.service

[Service]
Type=notify
User=openvcp
Group=openvcp
EnvironmentFile=/etc/openvcp/manager.env
ExecStart=/usr/bin/java -jar /opt/openvcp/manager/openvcp-manager.jar
Restart=on-failure
RestartSec=10
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
```

### Health Endpoints
- `GET /actuator/health` — liveness
- `GET /actuator/health/readiness` — readiness (DB, Redis, Agent connectivity)
- `GET /actuator/health/liveness` — liveness
- `GET /actuator/prometheus` — metrics
- `GET /actuator/info` — build info