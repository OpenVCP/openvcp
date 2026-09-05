# Communication Protocols

## UI ↔ Manager (HTTPS + WebSocket)

### REST API
- **Base URL**: `https://manager.openvcp.example.com/api/v1`
- **Authentication**: Bearer token (JWT) in `Authorization` header
- **Content-Type**: `application/json`
- **Accept**: `application/json`
- **Versioning**: URL path (`/api/v1/`, `/api/v2/`)

### WebSocket
- **Endpoint**: `wss://manager.openvcp.example.com/api/v1/ws`
- **Authentication**: Token in query param `?token=<jwt>` or subprotocol
- **Messages**: JSON-RPC 2.0 style
- **Channels**: Subscribe to topics (`tasks`, `events`, `metrics`, `alarms`)

#### WebSocket Message Format
```json
// Client → Server
{"type": "subscribe", "channels": ["tasks", "events"]}
{"type": "unsubscribe", "channels": ["tasks"]}

// Server → Client
{"type": "event", "channel": "tasks", "data": {"taskId": "...", "status": "RUNNING", "progress": 45}}
{"type": "event", "channel": "alarms", "data": {"alarmId": "...", "severity": "critical", "message": "..."}}
{"type": "ping"}
// Client responds: {"type": "pong"}
```

## Manager ↔ Agent (gRPC + mTLS)

### Transport
- **Protocol**: HTTP/2 gRPC
- **TLS**: Mutual TLS (mTLS) — both sides verify certificates
- **CA**: Manager operates internal CA, issues certs to Agents
- **Port**: 9090 (configurable)
- **Health**: gRPC Health Checking Protocol (`grpc.health.v1.Health`)

### Certificate Management
1. Manager generates root CA on first start
2. Agent generates CSR on first boot
3. Manager signs CSR → issues client cert (valid 90 days, auto-renew 30 days before expiry)
4. Agent stores cert/key in `/etc/openvcp/certs/`
5. Rotation: Agent requests renewal before expiry

### Stream Patterns
- **Unary**: Simple request/response (GetInstance, CreateNetwork)
- **Server Streaming**: Progress updates (CreateInstance, GetMetrics)
- **Client Streaming**: Bulk upload (future)
- **Bidirectional**: Console, real-time metrics

## Agent ↔ Incus

### Local (Unix Socket)
- **Socket**: `/var/lib/openvcp/engine.sock`
- **Protocol**: HTTP/1.1 over Unix domain socket
- **Authentication**: Peer credentials (SO_PEERCRED) — Agent runs in `openvcp-engine` group

### Remote (HTTPS)
- **Endpoint**: `https://openvcp-engine-cluster:8443`
- **Protocol**: HTTPS with client certificate
- **Certificate**: Incus trust password or pre-seeded cert

### API Version
- **Target**: Incus API 1.0 (stable)
- **Extensions**: Check `/1.0` for `api_extensions` before using features

### Project Scoping
- All calls include `?project=<project-name>` query parameter
- Default project: `openvcp` (created by Agent on registration)

## Manager ↔ Database (PostgreSQL)

### Connection
- **Pool**: HikariCP (default Spring Boot)
- **Size**: 20-50 connections per Manager node
- **SSL**: `sslmode=verify-full` with CA verification
- **Credentials**: From Vault/Secrets Manager, injected via env

### Migrations
- **Tool**: Flyway (Spring Boot integration)
- **Location**: `src/main/resources/db/migration/`
- **Naming**: `V{version}__{description}.sql` (e.g., `V1.0.0__initial_schema.sql`)
- **Repeatable**: `R__{description}.sql` (views, functions)

### Row-Level Security
```sql
-- Example RLS policy
ALTER TABLE instances ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON instances
  USING (tenant_id = current_setting('app.current_tenant')::uuid);
```
Application sets `app.current_tenant` via `SET LOCAL` on each transaction.

## Manager ↔ Cache (Redis)

### Connection
- **Client**: Lettuce (reactive) + Redisson (locks)
- **Cluster**: Redis Cluster mode (3+ masters) or Sentinel
- **SSL**: TLS enabled
- **Auth**: ACL user with limited permissions

### Key Patterns
| Pattern | TTL | Purpose |
|---------|-----|---------|
| `session:{token}` | 15m | JWT session cache |
| `lock:scheduler:{resource}` | 30s | Distributed lock |
| `lock:reconciler:{resource}` | 60s | Reconciliation lock |
| `ratelimit:{ip}:{endpoint}` | 1m | Rate limiting counter |
| `pubsub:events` | — | Real-time event broadcast |
| `pubsub:tasks:{taskId}` | — | Task progress updates |

## Metrics Export

### Prometheus
- **Manager**: `/actuator/prometheus` (Spring Boot Actuator + Micrometer)
- **Agent**: `:9100/metrics` (Prometheus Go client)
- **Incus**: Built-in `/1.0/metrics` (scraped by Agent)
- **Node Exporter**: `:9100` on each host (hardware/OS metrics)

### Key Metrics
| Metric | Type | Labels | Description |
|--------|------|--------|-------------|
| `openvcp_instances_total` | Gauge | tenant, project, cluster, host, type, status | Instance count |
| `openvcp_task_duration_seconds` | Histogram | tenant, project, operation, status | Task latency |
| `openvcp_reconciliation_drift_total` | Counter | tenant, project, resource, action | Drift detections |
| `openvcp_api_request_duration_seconds` | Histogram | method, endpoint, status | API latency |
| `openvcp_agent_heartbeat_age_seconds` | Gauge | host | Time since last heartbeat |

## Security Headers (HTTP)

```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' wss:
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
```

## CORS Policy
- **Allowed Origins**: Configured per deployment (explicit list, no wildcard)
- **Allowed Methods**: GET, POST, PUT, PATCH, DELETE, OPTIONS
- **Allowed Headers**: Authorization, Content-Type, Accept, X-Requested-With
- **Exposed Headers**: X-Total-Count, X-Page-Count, Link
- **Max Age**: 86400 (24h)
- **Credentials**: true (for cookie-based auth if used)