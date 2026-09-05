# OpenVCP Agent Architecture

## Overview
The Agent runs on every host managed by OpenVCP. It bridges the Control Plane (Manager) and the Virtualization Engine (Incus).

## Package Structure
```
agent/openvcp-agent/
├── cmd/agent/
│   └── main.go                    # Entry point
├── internal/
│   ├── host/                      # Host registration, heartbeat
│   ├── incus/                     # Incus client wrapper
│   ├── network/                   # Network management
│   ├── storage/                   # Storage management
│   ├── metrics/                   # Metrics collection
│   ├── tasks/                     # Task execution
│   ├── grpc/                      # gRPC server/client
│   └── config/                    # Configuration
├── pkg/
│   ├── incus/                     # Generated Incus Go client
│   └── proto/                     # Generated gRPC stubs
├── scripts/
│   ├── openvcp-agent.service      # systemd unit
│   ├── logrotate
│   └── install.sh
├── go.mod
├── go.sum
├── Makefile
├── Dockerfile
└── Containerfile
```

## Technology Stack
- **Go**: 1.22+
- **gRPC**: google.golang.org/grpc
- **mTLS**: crypto/tls, auto-rotation via Manager CA
- **Incus Client**: github.com/lxc/incus/v6/client
- **Metrics**: github.com/prometheus/client_golang
- **Logging**: github.com/rs/zerolog
- **Config**: github.com/spf13/viper
- **CLI**: github.com/spf13/cobra
- **Testing**: testify, gomock, testcontainers-go

## gRPC Service Definition
```protobuf
// pkg/proto/agent.proto
syntax = "proto3";
package openvcp.agent.v1;

service AgentService {
  // Instance lifecycle
  rpc CreateInstance(CreateInstanceRequest) returns (stream TaskProgress);
  rpc StartInstance(InstanceRequest) returns (stream TaskProgress);
  rpc StopInstance(InstanceRequest) returns (stream TaskProgress);
  rpc RestartInstance(InstanceRequest) returns (stream TaskProgress);
  rpc DeleteInstance(InstanceRequest) returns (stream TaskProgress);
  rpc GetInstance(InstanceRequest) returns (Instance);
  rpc ListInstances(ListInstancesRequest) returns (stream Instance);
  
  // Console
  rpc GetConsole(ConsoleRequest) returns (stream ConsoleData);
  
  // Images
  rpc ImportImage(ImportImageRequest) returns (stream TaskProgress);
  rpc DeleteImage(ImageRequest) returns (Empty);
  
  // Network
  rpc CreateNetwork(NetworkRequest) returns (Network);
  rpc UpdateNetwork(NetworkRequest) returns (Network);
  rpc DeleteNetwork(NetworkRequest) returns (Empty);
  rpc ListNetworks(Empty) returns (stream Network);
  
  // Storage
  rpc CreateStoragePool(StoragePoolRequest) returns (StoragePool);
  rpc DeleteStoragePool(StoragePoolRequest) returns (Empty);
  rpc CreateVolume(VolumeRequest) returns (Volume);
  rpc DeleteVolume(VolumeRequest) returns (Empty);
  rpc SnapshotVolume(SnapshotRequest) returns (Volume);
  
  // Metrics
  rpc GetMetrics(MetricsRequest) returns (stream MetricPoint);
  rpc SubscribeMetrics(MetricsRequest) returns (stream MetricPoint);
  
  // Host
  rpc RegisterHost(HostRegistration) returns (HostConfig);
  rpc Heartbeat(HeartbeatRequest) returns (HeartbeatResponse);
  rpc GetHostInfo(Empty) returns (HostInfo);
}

// Messages defined...
```

## Configuration
```yaml
# /etc/openvcp/agent.yaml
agent:
  id: ""                           # Set by Manager on registration
  name: ""                         # Hostname by default
  labels: {}
  
manager:
  endpoint: "manager.openvcp.internal:9090"
  ca_cert: "/etc/openvcp/certs/manager-ca.pem"
  client_cert: "/etc/openvcp/certs/agent-cert.pem"
  client_key: "/etc/openvcp/certs/agent-key.pem"
  
engine:
  socket: "/var/lib/openvcp/engine.sock"
  project: "openvcp"
  
metrics:
  listen: ":9100"
  interval: 30s
  
log:
  level: "info"
  format: "json"
  output: "journald"
```

## Security
- **mTLS**: All gRPC mutually authenticated
- **Certificates**: Manager CA, auto-rotated (90d validity, renew at 60d)
- **User**: Runs as `openvcp-agent` (non-root)
- **Engine Access**: Unix socket (group `openvcp-engine`) or client cert
- **File Permissions**: Config 600, certs 400, keys 400
- **SELinux**: Custom `openvcp_agent_t` domain

## Build & Deploy
```bash
# Build
make build          # CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o bin/openvcp-agent ./cmd/agent

# Build multi-arch
make build-all      # amd64, arm64

# Package
make rpm            # RPM package
make deb            # DEB package
make container      # Container image

# Install
sudo make install   # Copies binary, systemd unit, config template
```

## Systemd Unit
```ini
# /etc/systemd/system/openvcp-agent.service
[Unit]
Description=OpenVCP Agent
After=network.target openvcp-engine.service
Requires=openvcp-engine.service

[Service]
Type=notify
User=openvcp-agent
Group=openvcp-agent
EnvironmentFile=-/etc/openvcp/agent.env
ExecStart=/usr/local/bin/openvcp-agent
Restart=on-failure
RestartSec=5
LimitNOFILE=65536
AmbientCapabilities=CAP_DAC_OVERRIDE CAP_SYS_ADMIN

[Install]
WantedBy=multi-user.target
```

## Health Checks
- **Liveness**: gRPC health check (`grpc.health.v1.Health/Check`)
- **Readiness**: Incus connectivity + Manager connectivity + cert valid
- **Startup**: Registration complete + first heartbeat sent

## Upgrade Process
1. Manager detects version mismatch on heartbeat
2. Manager streams new binary to Agent (`UpdateAgent` RPC)
3. Agent validates checksum (SHA256) and signature
4. Atomically replaces binary (`rename()` syscall)
5. Agent triggers systemd reload (`systemctl reload openvcp-agent`)
6. Agent re-registers with Manager