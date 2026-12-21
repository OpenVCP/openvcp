// Package collector gathers metrics from the native OpenVCP Engine and Linux.
package collector

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/prometheus/client_golang/prometheus"
)

const defaultEngine = "/usr/libexec/openvcp/openvcp-engine"

type VolumeMetric struct {
	Pool, Name, ContentType string
	SizeBytes               int64
}
type Collector struct {
	mu                   sync.RWMutex
	engine               string
	registry             *prometheus.Registry
	up                   prometheus.Gauge
	scrapeErrors         prometheus.Counter
	hostResources        *Resources
	instances            []Instance
	instanceState        map[string]*InstanceState
	storagePools         []StoragePool
	poolUsage, poolTotal map[string]int64
	volumes              []VolumeMetric
	networks             []Network
	images               []Image
	collectedAt          time.Time
}

func New(enginePath string) (*Collector, error) {
	if strings.TrimSpace(enginePath) == "" {
		enginePath = defaultEngine
	}
	c := &Collector{engine: enginePath, registry: prometheus.NewRegistry(), instanceState: map[string]*InstanceState{}, poolUsage: map[string]int64{}, poolTotal: map[string]int64{}, up: prometheus.NewGauge(prometheus.GaugeOpts{Name: metric("agent_up"), Help: "1 if the OpenVCP agent is running and scraping successfully."}), scrapeErrors: prometheus.NewCounter(prometheus.CounterOpts{Name: metric("agent_scrape_errors_total"), Help: "Total native collection errors."})}
	c.registry.MustRegister(c.up, c.scrapeErrors, NativeCollector{c})
	return c, nil
}
func (c *Collector) Registry() *prometheus.Registry { return c.registry }
func (c *Collector) CollectedAt() time.Time {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.collectedAt
}
func (c *Collector) SnapshotResources() *Resources {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.hostResources
}
func (c *Collector) SnapshotInstances() []Instance {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]Instance(nil), c.instances...)
}
func (c *Collector) SnapshotStates() map[string]*InstanceState {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.instanceState
}
func (c *Collector) SnapshotPools() []StoragePool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]StoragePool(nil), c.storagePools...)
}
func (c *Collector) SnapshotVolumes() []VolumeMetric {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]VolumeMetric(nil), c.volumes...)
}
func (c *Collector) SnapshotPoolUsage() map[string]int64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return cloneCounters(c.poolUsage)
}
func (c *Collector) SnapshotPoolTotal() map[string]int64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return cloneCounters(c.poolTotal)
}
func (c *Collector) SnapshotNetworks() []Network {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]Network(nil), c.networks...)
}
func (c *Collector) SnapshotImages() []Image {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return append([]Image(nil), c.images...)
}

func (c *Collector) command(args ...string) (json.RawMessage, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, c.engine, args...).Output()
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if err != nil {
		return nil, err
	}
	if !json.Valid(out) {
		return nil, errors.New("engine returned invalid JSON")
	}
	return out, nil
}
func (c *Collector) inventory(kind string) ([]map[string]any, error) {
	b, err := c.command(kind)
	if err != nil {
		return nil, err
	}
	var report struct {
		Data []map[string]any `json:"data"`
	}
	if err := json.Unmarshal(b, &report); err != nil {
		return nil, err
	}
	return report.Data, nil
}
func (c *Collector) Collect() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	failed := false
	cpu := runtime.NumCPU()
	c.hostResources = &Resources{CPU: CPUResource{Total: cpu}}
	if data, err := c.command("metrics-json"); err == nil {
		var v struct {
			MemoryTotalBytes, MemoryUsedBytes uint64
			Load1                             float64
		}
		if json.Unmarshal(data, &v) == nil {
			c.hostResources.Memory = MemoryResource{Total: v.MemoryTotalBytes, Used: v.MemoryUsedBytes}
			c.hostResources.Load.Average1Min = v.Load1
		} else {
			failed = true
		}
	} else {
		failed = true
	}
	if data, err := c.inventory("machines"); err == nil {
		c.instances = nil
		for _, v := range data {
			c.instances = append(c.instances, Instance{Name: stringValue(v["name"]), Status: stringValue(v["status"]), Type: "virtual-machine"})
		}
	} else {
		failed = true
	}
	if data, err := c.inventory("containers"); err == nil {
		for _, v := range data {
			c.instances = append(c.instances, Instance{Name: stringValue(v["name"]), Status: stringValue(v["status"]), Type: "container"})
		}
	} else {
		failed = true
	}
	c.instanceState = map[string]*InstanceState{}
	for _, instance := range c.instances {
		c.instanceState[instance.Name] = &InstanceState{
			Disk:    map[string]DiskState{},
			Network: map[string]NetworkState{},
		}
		command := "machine-info"
		if instance.Type == "container" {
			command = "container-info"
		}
		if info, err := c.command(command, instance.Name); err == nil {
			var details map[string]any
			if json.Unmarshal(info, &details) == nil {
				state := c.instanceState[instance.Name]
				state.Memory.Total = uintValue(details["memory_mib"]) * 1024 * 1024
				if disk := uintValue(details["disk_mib"]); disk > 0 {
					state.Disk["root"] = DiskState{Total: disk * 1024 * 1024}
				}
			}
		} else {
			if strings.EqualFold(instance.Status, "running") {
				failed = true
			}
		}
		driver := "machine"
		if instance.Type == "container" {
			driver = "container"
		}
		if metrics, err := c.command("workload-metrics", driver, instance.Name); err == nil {
			var sample struct {
				CPU struct {
					UsageNanoseconds uint64 `json:"usageNanoseconds"`
				} `json:"cpu"`
				Memory struct {
					UsageBytes uint64 `json:"usageBytes"`
					LimitBytes uint64 `json:"limitBytes"`
				} `json:"memory"`
				Disk struct {
					IO struct {
						UsageBytes uint64 `json:"usageBytes"`
						TotalBytes uint64 `json:"totalBytes"`
					} `json:"io"`
				} `json:"disk"`
				Network map[string]struct {
					Counters Counter `json:"counters"`
				} `json:"network"`
			}
			if json.Unmarshal(metrics, &sample) == nil {
				state := c.instanceState[instance.Name]
				state.CPU.Usage = sample.CPU.UsageNanoseconds
				state.Memory.Usage = sample.Memory.UsageBytes
				if sample.Memory.LimitBytes > 0 {
					state.Memory.Total = sample.Memory.LimitBytes
				}
				state.Disk["io"] = DiskState{Usage: sample.Disk.IO.UsageBytes, Total: sample.Disk.IO.TotalBytes}
				for iface, net := range sample.Network {
					state.Network[iface] = NetworkState{Counters: net.Counters}
				}
			}
		} else if strings.EqualFold(instance.Status, "running") {
			failed = true
		}
	}
	if data, err := c.inventory("pools"); err == nil {
		c.storagePools = nil
		c.poolUsage = map[string]int64{}
		c.poolTotal = map[string]int64{}
		c.volumes = nil
		for _, v := range data {
			name := stringValue(v["name"])
			c.storagePools = append(c.storagePools, StoragePool{Name: name, Driver: stringValue(v["driver"])})
			if resources, err := c.command("pool-resources", name); err == nil {
				var sample struct {
					TotalBytes uint64 `json:"totalBytes"`
					UsedBytes  uint64 `json:"usedBytes"`
				}
				if json.Unmarshal(resources, &sample) == nil {
					c.poolTotal[name] = int64(sample.TotalBytes)
					c.poolUsage[name] = int64(sample.UsedBytes)
				}
			} else {
				failed = true
			}
			if volumes, err := c.command("volumes", name); err == nil {
				var report struct {
					Data []map[string]any `json:"data"`
				}
				if json.Unmarshal(volumes, &report) == nil {
					for _, volume := range report.Data {
						c.volumes = append(c.volumes, VolumeMetric{
							Pool:        name,
							Name:        stringValue(volume["name"]),
							ContentType: stringValue(volume["contentType"]),
							SizeBytes:   int64(uintValue(volume["sizeBytes"])),
						})
					}
				} else {
					failed = true
				}
			} else {
				failed = true
			}
		}
	} else {
		failed = true
	}
	if data, err := c.inventory("networks"); err == nil {
		c.networks = nil
		for _, v := range data {
			c.networks = append(c.networks, Network{Name: stringValue(v["name"]), Type: stringValue(v["type"]), Status: stringValue(v["status"])})
		}
	} else {
		failed = true
	}
	if data, err := c.inventory("images"); err == nil {
		c.images = nil
		for _, v := range data {
			c.images = append(c.images, Image{Fingerprint: stringValue(v["fingerprint"]), Architecture: stringValue(v["architecture"]), Size: uintValue(v["size"])})
		}
	} else {
		failed = true
	}
	c.collectedAt = time.Now()
	if failed {
		c.scrapeErrors.Inc()
		c.up.Set(0)
		return errors.New("one or more native inventory categories failed")
	}
	c.up.Set(1)
	return nil
}
func cloneCounters(input map[string]int64) map[string]int64 {
	output := make(map[string]int64, len(input))
	for key, value := range input {
		output[key] = value
	}
	return output
}
func stringValue(v any) string { s, _ := v.(string); return s }
func uintValue(v any) uint64 {
	switch n := v.(type) {
	case float64:
		return uint64(n)
	case float32:
		return uint64(n)
	case uint64:
		return n
	case uint32:
		return uint64(n)
	case int64:
		if n > 0 {
			return uint64(n)
		}
	case int:
		if n > 0 {
			return uint64(n)
		}
	case json.Number:
		value, _ := n.Int64()
		if value > 0 {
			return uint64(value)
		}
	case string:
		value, _ := strconv.ParseUint(n, 10, 64)
		return value
	}
	return 0
}
func parseSize(s string) int64 {
	var v float64
	var unit string
	if _, err := fmt.Sscanf(s, "%f%s", &v, &unit); err != nil {
		return 0
	}
	mult := map[string]float64{"B": 1, "KIB": 1 << 10, "MIB": 1 << 20, "GIB": 1 << 30, "TIB": 1 << 40}
	return int64(v * mult[strings.ToUpper(unit)])
}
