# Agent Architecture Deep Dive

## Process Model
```
┌─────────────────────────────────────────────────────────────┐
│                      openvcp-agent                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                   Main Goroutine                     │   │
│  │  - Signal handling (SIGTERM, SIGHUP)                │   │
│  │  - Config reload on SIGHUP                          │   │
│  │  - Graceful shutdown (drain tasks, close gRPC)      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ gRPC Server  │  │ Metrics HTTP │  │ Cert Watcher │     │
│  │ (Port 9091)  │  │ (Port 9100)  │  │ (fsnotify)   │     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                 │                 │              │
│         ▼                 ▼                 ▼              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                  Task Engine                         │   │
│  │  - Concurrent task execution (semaphore limited)    │   │
│  │  - Progress streaming via gRPC                       │   │
│  │  - Retry with exponential backoff                    │   │
│  │  - Cancellation support                              │   │
│  └─────────────────────────────────────────────────────┘   │
│         │                 │                 │              │
│         ▼                 ▼                 ▼              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Incus Client │  │ Net Manager  │  │ Storage Mgr  │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

## Concurrency Model

### Task Execution
- **Semaphore**: Max concurrent tasks configurable (default: 10)
- **Goroutine per task**: Each task runs in own goroutine
- **Context**: Propagated for cancellation, timeouts
- **Progress**: Streamed via gRPC server streaming RPC

```go
// internal/tasks/engine.go
type TaskEngine struct {
    semaphore   chan struct{}  // Limits concurrency
    activeTasks sync.Map       // taskID -> *TaskContext
    engineClient *engine.Client
    netMgr      *network.Manager
    storageMgr  *storage.Manager
}

func (e *TaskEngine) Execute(ctx context.Context, task *Task) error {
    select {
    case e.semaphore <- struct{}{}:
        defer func() { <-e.semaphore }()
    case <-ctx.Done():
        return ctx.Err()
    }
    
    taskCtx := &TaskContext{task: task, cancel: context.CancelCauseFunc}
    e.activeTasks.Store(task.ID, taskCtx)
    defer e.activeTasks.Delete(task.ID)
    
    return e.runTask(taskCtx)
}
```

### gRPC Streaming
```go
// Server streaming for progress
func (s *AgentServer) CreateInstance(req *CreateInstanceRequest, stream AgentService_CreateInstanceServer) error {
    taskID := uuid.New().String()
    
    // Send initial progress
    stream.Send(&TaskProgress{TaskId: taskID, Status: TaskStatus_RUNNING, Progress: 0})
    
    // Execute in background
    go func() {
        err := s.taskEngine.Execute(stream.Context(), &Task{
            ID: taskID,
            Type: "create-instance",
            Params: req,
            ProgressCallback: func(p TaskProgress) {
                stream.Send(&p)  // Non-blocking send
            },
        })
        
        finalStatus := TaskStatus_SUCCESS
        if err != nil {
            finalStatus = TaskStatus_FAILED
        }
        stream.Send(&TaskProgress{TaskId: taskID, Status: finalStatus, Progress: 100})
    }()
    
    // Keep stream open until context cancelled
    <-stream.Context().Done()
    return stream.Context().Err()
}
```

## Incus Client Wrapper

### Connection Pool
- Reuses HTTP client with connection pooling
- Unix socket transport (local) or TLS (remote)
- Automatic retry with backoff for transient errors

```go
// internal/engine/client.go
type Client struct {
    httpClient *http.Client
    baseURL    string
    project    string
    mu         sync.RWMutex
    certReloader *tls.CertificateReloader
}

func NewClient(socketPath, project string) (*Client, error) {
    // Unix socket transport
    transport := &http.Transport{
        DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
            return net.Dial("unix", socketPath)
        },
        MaxIdleConns: 10,
        IdleConnTimeout: 90 * time.Second,
    }
    
    return &Client{
        httpClient: &http.Client{Transport: transport, Timeout: 30 * time.Second},
        baseURL: "http://unix.socket",
        project: project,
    }, nil
}
```

### Key Operations
```go
func (c *Client) CreateInstance(ctx context.Context, req CreateInstanceRequest) (*Instance, error) {
    // POST /1.0/instances?project=openvcp
    // Body: {name, type, source, config, devices, profiles}
}

func (c *Client) GetInstanceState(ctx context.Context, name string) (*InstanceState, error) {
    // GET /1.0/instances/{name}/state?project=openvcp&recursive=true
}

func (c *Client) GetConsole(ctx context.Context, name, consoleType string) (io.ReadWriteCloser, error) {
    // GET /1.0/instances/{name}/console?type=vga&project=openvcp
    // Returns WebSocket connection (hijacked HTTP)
}
```

## Network Manager

### OVN Integration
- Uses `ovn-nbctl` CLI or Go OVN NB client (libovsdb)
- Manages logical switches, routers, ACLs, load balancers
- Syncs with Manager's IPAM for allocations

```go
// internal/network/ovn.go
type OVNManager struct {
    nbClient *ovsdb.Client
    nbSchema *ovsdb.DatabaseSchema
}

func (m *OVNManager) CreateLogicalSwitch(name string, subnet *net.IPNet) error {
    // Create Logical_Switch row
    // Create Logical_Switch_Port for each host chassis
    // Add ACLs for security groups
}
```

### Linux Bridge / VLAN / VXLAN
- Direct `netlink` (github.com/vishvananda/netlink) or shell out to `ip`
- Persistent config via NetworkManager keyfile / systemd-networkd .netdev

## Storage Manager

### Driver Interface
```go
// internal/storage/driver.go
type Driver interface {
    CreatePool(ctx context.Context, pool StoragePool) error
    DeletePool(ctx context.Context, name string) error
    GetPoolInfo(ctx context.Context, name string) (*PoolInfo, error)
    CreateVolume(ctx context.Context, vol Volume) error
    DeleteVolume(ctx context.Context, pool, name string) error
    SnapshotVolume(ctx context.Context, pool, volume, snapshot string) error
    GetVolumeInfo(ctx context.Context, pool, name string) (*VolumeInfo, error)
}

var Drivers = map[string]func() Driver{
    "dir":    func() Driver { return &DirDriver{} },
    "lvm":    func() Driver { return &LvmDriver{} },
    "zfs":    func() Driver { return &ZfsDriver{} },
    "ceph":   func() Driver { return &CephDriver{} },
    "btrfs":  func() Driver { return &BtrfsDriver{} },
}
```

## Metrics Collection

### Collectors
```go
// internal/metrics/collectors.go
type Collectors struct {
    host     *HostCollector
    engine    *EngineCollector
    network  *NetworkCollector
    storage  *StorageCollector
}

func (c *Collectors) CollectAll(ctx context.Context) []MetricPoint {
    var points []MetricPoint
    points = append(points, c.host.Collect(ctx)...)
    points = append(points, c.incus.Collect(ctx)...)
    points = append(points, c.network.Collect(ctx)...)
    points = append(points, c.storage.Collect(ctx)...)
    return points
}
```

### Exposed Metrics
| Metric | Type | Labels |
|--------|------|--------|
| `openvcp_host_cpu_usage` | Gauge | host, mode (user/system/iowait) |
| `openvcp_host_memory_bytes` | Gauge | host, type (total/available/used) |
| `openvcp_host_disk_bytes` | Gauge | host, device, type (total/free) |
| `openvcp_instance_cpu_seconds_total` | Counter | host, instance, type (vm/container) |
| `openvcp_instance_memory_bytes` | Gauge | host, instance, type (usage/limit) |
| `openvcp_instance_network_bytes_total` | Counter | host, instance, direction (rx/tx) |
| `openvcp_instance_disk_bytes_total` | Counter | host, instance, direction (read/write) |
| `openvcp_storage_pool_bytes` | Gauge | host, pool, type (total/used/available) |

## Certificate Rotation

### Manager-Issued Certificates
1. Agent generates CSR on startup (if no cert)
2. Sends CSR to Manager via `RegisterHost` RPC
3. Manager signs with internal CA (CFSSL or native Go)
4. Manager returns cert + CA chain
5. Agent writes to `/etc/openvcp/certs/`
6. Background goroutine watches for expiry (fsnotify)
7. At 60 days before expiry: repeat CSR → renew

### Incus Certificates
- If using remote Incus: Manager provisions client cert for Agent
- Stored in `/etc/openvcp/certs/engine-client.{pem,key}`
- Rotated same as Manager certs