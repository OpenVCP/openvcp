package collector

type CPUResource struct{ Total int }
type MemoryResource struct{ Total, Used uint64 }
type LoadResource struct{ Average1Min float64 }
type Resources struct {
	CPU    CPUResource
	Memory MemoryResource
	Load   LoadResource
}
type Instance struct{ Name, Status, Type string }
type Counter struct {
	BytesReceived uint64 `json:"bytesReceived"`
	BytesSent     uint64 `json:"bytesSent"`
}
type DiskState struct{ Usage, Total uint64 }
type NetworkState struct{ Counters Counter }
type InstanceState struct {
	CPU     struct{ Usage uint64 }
	Memory  struct{ Usage, Total uint64 }
	Disk    map[string]DiskState
	Network map[string]NetworkState
}
type StoragePool struct{ Name, Driver string }
type Network struct{ Name, Type, Status string }
type Image struct {
	Fingerprint, Architecture string
	Size                      uint64
}
