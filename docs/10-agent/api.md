# gRPC API Specification

## Overview
Manager ↔ Agent communication uses gRPC with mTLS.

## Service Definition

```protobuf
syntax = "proto3";

package openvcp.agent.v1;

option go_package = "github.com/rsdenck/openvcp/agent/openvcp-agent/pkg/proto";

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
  rpc ListImages(ListImagesRequest) returns (stream Image);
  
  // Networks
  rpc CreateNetwork(NetworkRequest) returns (Network);
  rpc UpdateNetwork(NetworkRequest) returns (Network);
  rpc DeleteNetwork(NetworkRequest) returns (Empty);
  rpc ListNetworks(Empty) returns (stream Network);
  
  // Storage
  rpc CreateStoragePool(StoragePoolRequest) returns (StoragePool);
  rpc DeleteStoragePool(StoragePoolRequest) returns (Empty);
  rpc ListStoragePools(Empty) returns (stream StoragePool);
  rpc CreateVolume(VolumeRequest) returns (Volume);
  rpc DeleteVolume(VolumeRequest) returns (Empty);
  rpc SnapshotVolume(SnapshotRequest) returns (Volume);
  rpc ListVolumes(ListVolumesRequest) returns (stream Volume);
  
  // Metrics
  rpc GetMetrics(MetricsRequest) returns (stream MetricPoint);
  rpc SubscribeMetrics(MetricsRequest) returns (stream MetricPoint);
  
  // Host
  rpc RegisterHost(HostRegistration) returns (HostConfig);
  rpc Heartbeat(HeartbeatRequest) returns (HeartbeatResponse);
  rpc GetHostInfo(Empty) returns (HostInfo);
  
  // Tasks
  rpc ExecuteTask(TaskRequest) returns (stream TaskProgress);
  rpc CancelTask(TaskRequest) returns (Empty);
}

// ============================================================
// Messages
// ============================================================

message Empty {}

message TaskProgress {
  string task_id = 1;
  TaskStatus status = 2;
  int32 progress = 3;        // 0-100
  string current_step = 4;
  string message = 5;
  int64 timestamp = 6;
}

enum TaskStatus {
  TASK_STATUS_UNSPECIFIED = 0;
  TASK_STATUS_PENDING = 1;
  TASK_STATUS_RUNNING = 2;
  TASK_STATUS_SUCCESS = 3;
  TASK_STATUS_FAILED = 4;
  TASK_STATUS_CANCELLED = 5;
  TASK_STATUS_RETRYING = 6;
}

// Instance
message InstanceRequest {
  string project = 1;
  string name = 2;
}

message ListInstancesRequest {
  string project = 1;
  string type_filter = 2;  // "virtual-machine" | "container" | ""
}

message Instance {
  string id = 1;
  string project = 2;
  string name = 3;
  string type = 4;
  string status = 5;
  string power_state = 6;
  InstanceConfig config = 7;
  InstanceDevices devices = 8;
  InstanceResources resources = 9;
  string host = 10;
  string location = 11;
  map<string, string> metadata = 12;
  int64 created_at = 13;
  int64 updated_at = 14;
}

message InstanceConfig {
  map<string, string> config = 1;
}

message InstanceDevices {
  map<string, Device> devices = 1;
}

message Device {
  string type = 1;
  map<string, string> properties = 2;
}

message InstanceResources {
  int32 cpu = 1;
  int64 memory = 2;  // bytes
  map<string, DiskDevice> disks = 3;
}

message DiskDevice {
  int64 size = 1;  // bytes
  string pool = 2;
  string path = 3;
}

message CreateInstanceRequest {
  string project = 1;
  string name = 2;
  string type = 3;  // "virtual-machine" | "container"
  string source_image = 4;
  InstanceConfig config = 5;
  InstanceDevices devices = 6;
  InstanceResources resources = 7;
  repeated string profiles = 8;
  string cloud_init = 9;  // user-data
}

// Console
message ConsoleRequest {
  string project = 1;
  string name = 2;
  string type = 3;  // "vga" | "serial"
}

message ConsoleData {
  bytes data = 1;
  bool is_stderr = 2;
}

// Images
message ImportImageRequest {
  string project = 1;
  string source_url = 2;
  string alias = 3;
  bool public = 4;
  bool auto_update = 5;
}

message ImageRequest {
  string project = 1;
  string fingerprint = 2;
}

message ListImagesRequest {
  string project = 1;
}

message Image {
  string fingerprint = 1;
  string alias = 2;
  string type = 3;
  string architecture = 4;
  int64 size = 5;
  string description = 6;
  map<string, string> properties = 7;
  int64 created_at = 8;
  int64 updated_at = 9;
  bool cached = 10;
  bool auto_update = 11;
}

// Networks
message NetworkRequest {
  string project = 1;
  string name = 2;
  string type = 3;  // "bridge" | "vlan" | "vxlan" | "ovn" | "physical"
  NetworkConfig config = 4;
  string description = 5;
}

message NetworkConfig {
  string bridge = 1;
  int32 vlan = 2;
  int32 vxlan_vni = 3;
  string vxlan_group = 4;
  string ipv4_cidr = 5;
  string ipv6_cidr = 6;
  string gateway_v4 = 7;
  string gateway_v6 = 8;
  repeated string dns_servers = 9;
  string dns_domain = 10;
  bool dhcp = 11;
  string dhcp_start = 12;
  string dhcp_end = 13;
  int32 mtu = 14;
}

message Network {
  string project = 1;
  string name = 2;
  string type = 3;
  NetworkConfig config = 4;
  string description = 5;
  string managed_by = 6;  // "openvcp" | "engine" | "external"
  string status = 7;
  map<string, string> metadata = 8;
  int64 created_at = 9;
  int64 updated_at = 10;
}

// Storage
message StoragePoolRequest {
  string name = 1;
  string driver = 2;  // "dir" | "lvm" | "lvmthin" | "zfs" | "ceph" | "btrfs"
  map<string, string> config = 3;
  string description = 4;
}

message StoragePool {
  string name = 1;
  string driver = 2;
  map<string, string> config = 3;
  string description = 4;
  int64 total_space = 5;
  int64 used_space = 6;
  string status = 7;
  map<string, string> metadata = 8;
}

message VolumeRequest {
  string pool = 1;
  string name = 2;
  string type = 3;  // "block" | "filesystem" | "iso"
  int64 size = 4;
  string content_type = 5;
  string source_volume = 6;
  string source_snapshot = 7;
  map<string, string> config = 8;
}

message Volume {
  string pool = 1;
  string name = 2;
  string type = 3;
  int64 size = 4;
  string content_type = 5;
  string status = 6;
  map<string, string> config = 7;
  int64 created_at = 8;
}

message SnapshotRequest {
  string pool = 1;
  string volume = 2;
  string name = 3;
  bool stateful = 4;
}

message ListVolumesRequest {
  string pool = 1;
}

// Metrics
message MetricsRequest {
  string project = 1;
  string instance = 2;  // empty = all
  repeated string metric_names = 3;  // empty = all
}

message MetricPoint {
  string name = 1;
  map<string, string> labels = 2;
  double value = 3;
  int64 timestamp = 4;
}

// Host
message HostRegistration {
  string hostname = 1;
  string fqdn = 2;
  string management_ip = 3;
  repeated string data_ips = 4;
  string zone = 5;
  int32 cpu_cores = 6;
  int32 cpu_threads = 7;
  int64 memory_bytes = 8;
  map<string, string> labels = 9;
  string agent_version = 10;
  string incus_version = 11;
}

message HostConfig {
  string agent_id = 1;
  string ca_cert = 2;
  string client_cert = 3;
  string client_key = 4;
  int64 heartbeat_interval = 5;
  map<string, string> config = 6;
}

message HeartbeatRequest {
  string agent_id = 1;
  HostStatus status = 2;
  int32 cpu_usage = 3;  // percent * 100
  int64 memory_usage = 4;  // bytes
  int64 disk_usage = 5;  // bytes
  repeated InstanceSummary instances = 6;
}

message HeartbeatResponse {
  bool config_changed = 1;
  map<string, string> config = 2;
  repeated TaskRequest pending_tasks = 3;
}

message HostStatus {
  string status = 1;  // "online" | "offline" | "maintenance" | "error"
  string message = 2;
}

message InstanceSummary {
  string project = 1;
  string name = 2;
  string type = 3;
  string status = 3;
  int32 cpu_usage = 4;
  int64 memory_usage = 5;
}

message HostInfo {
  string id = 1;
  string name = 2;
  string fqdn = 3;
  string management_ip = 4;
  repeated string data_ips = 5;
  string zone = 6;
  int32 cpu_cores = 7;
  int32 cpu_threads = 8;
  int64 memory_bytes = 9;
  map<string, string> labels = 10;
  string agent_version = 11;
  string incus_version = 12;
  string status = 13;
  int64 last_heartbeat = 14;
}

// Tasks
message TaskRequest {
  string task_id = 1;
  string type = 2;
  map<string, string> params = 3;
  int32 priority = 4;
}
```