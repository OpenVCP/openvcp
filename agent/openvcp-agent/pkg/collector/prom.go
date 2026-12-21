package collector

import (
	"os"

	"github.com/prometheus/client_golang/prometheus"
)

// NativeCollector implements prometheus.Collector, materialising metrics from
// the latest native Engine snapshot on every scrape so stale resources disappear
// automatically and no gauges need pre-registration.
type NativeCollector struct {
	c *Collector
}

// Collect emits every resource metric from the cached snapshot.
func (ic NativeCollector) Collect(ch chan<- prometheus.Metric) {
	ic.c.mu.RLock()
	defer ic.c.mu.RUnlock()
	node := hostname()
	base := prometheus.Labels{"host": node, "node": node}

	if ic.c.hostResources != nil {
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("host_cpu_cores_total"), "Total CPU cores on the host.", nil, base),
			prometheus.GaugeValue, float64(ic.c.hostResources.CPU.Total))
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("host_memory_bytes"), "Total host memory in bytes.", nil, base),
			prometheus.GaugeValue, float64(ic.c.hostResources.Memory.Total))
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("host_memory_used_bytes"), "Used host memory in bytes.", nil, base),
			prometheus.GaugeValue, float64(ic.c.hostResources.Memory.Used))
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("host_load1"), "Host load average over 1 minute.", nil, base),
			prometheus.GaugeValue, float64(ic.c.hostResources.Load.Average1Min))
	}

	// Instances (workloads)
	for _, inst := range ic.c.instances {
		status := inst.Status
		common := prometheus.Labels{"host": node, "node": node, "instance": inst.Name, "type": string(inst.Type)}

		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("instance_info"), "Instance metadata.", []string{"status"}, common),
			prometheus.GaugeValue, 1, status)

		st, ok := ic.c.instanceState[inst.Name]
		if !ok {
			continue
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("instance_cpu_usage_nanoseconds"), "CPU usage in nanoseconds.", []string{"status"}, common),
			prometheus.GaugeValue, float64(st.CPU.Usage), status)
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("instance_memory_usage_bytes"), "Memory usage in bytes.", []string{"status"}, common),
			prometheus.GaugeValue, float64(st.Memory.Usage), status)
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("instance_memory_limit_bytes"), "Memory limit in bytes.", []string{"status"}, common),
			prometheus.GaugeValue, float64(st.Memory.Total), status)
		for dev, d := range st.Disk {
			dl := prometheus.Labels{"host": node, "node": node, "instance": inst.Name, "device": dev}
			ch <- prometheus.MustNewConstMetric(
				prometheus.NewDesc(metric("instance_disk_usage_bytes"), "Disk usage in bytes.", nil, dl),
				prometheus.GaugeValue, float64(d.Usage))
			ch <- prometheus.MustNewConstMetric(
				prometheus.NewDesc(metric("instance_disk_total_bytes"), "Disk total size in bytes.", nil, dl),
				prometheus.GaugeValue, float64(d.Total))
		}
		for iface, net := range st.Network {
			il := prometheus.Labels{"host": node, "node": node, "instance": inst.Name, "interface": iface}
			ch <- prometheus.MustNewConstMetric(
				prometheus.NewDesc(metric("instance_network_rx_bytes"), "Network received bytes.", nil, il),
				prometheus.GaugeValue, float64(net.Counters.BytesReceived))
			ch <- prometheus.MustNewConstMetric(
				prometheus.NewDesc(metric("instance_network_tx_bytes"), "Network transmitted bytes.", nil, il),
				prometheus.GaugeValue, float64(net.Counters.BytesSent))
		}
	}

	// Storage pools
	for _, pool := range ic.c.storagePools {
		pl := prometheus.Labels{"host": node, "node": node, "pool": pool.Name, "driver": pool.Driver}
		used := int64(0)
		if ic.c.poolUsage != nil {
			used = ic.c.poolUsage[pool.Name]
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("storage_pool_used_bytes"), "Used storage pool bytes.", nil, pl),
			prometheus.GaugeValue, float64(used))
		total := int64(0)
		if ic.c.poolTotal != nil {
			total = ic.c.poolTotal[pool.Name]
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("storage_pool_total_bytes"), "Total storage pool capacity in bytes.", nil, pl),
			prometheus.GaugeValue, float64(total))
	}

	// Volumes
	for _, v := range ic.c.volumes {
		vl := prometheus.Labels{
			"host": node, "node": node,
			"pool": v.Pool, "volume": v.Name, "content_type": v.ContentType,
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("volume_size_bytes"), "Volume size in bytes.", nil, vl),
			prometheus.GaugeValue, float64(v.SizeBytes))
	}

	// Networks
	for _, n := range ic.c.networks {
		nl := prometheus.Labels{"host": node, "node": node, "network": n.Name, "type": n.Type}
		state := 0.0
		if n.Status == "Created" {
			state = 1
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("network_state_up"), "1 if the network is up.", nil, nl),
			prometheus.GaugeValue, state)
	}

	// Images
	for _, img := range ic.c.images {
		fingerprint := img.Fingerprint
		if len(fingerprint) > 12 {
			fingerprint = fingerprint[:12]
		}
		il := prometheus.Labels{
			"host": node, "node": node,
			"image": fingerprint, "architecture": img.Architecture,
		}
		ch <- prometheus.MustNewConstMetric(
			prometheus.NewDesc(metric("image_size_bytes"), "Image size in bytes.", nil, il),
			prometheus.GaugeValue, float64(img.Size))
	}
}

// Describe implements prometheus.Collector.
func (ic NativeCollector) Describe(ch chan<- *prometheus.Desc) {
	ch <- prometheus.NewDesc(metric("collector"), "OpenVCP resource collector.", nil, nil)
}

// PoolUsageBytes sums the sizes of volumes hosted on the pool as a usable
// proxy for utilised capacity.
func (c *Collector) PoolUsageBytes(pool string) int64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	var total int64
	for _, v := range c.volumes {
		if v.Pool == pool {
			total += v.SizeBytes
		}
	}
	return total
}

func hostname() string {
	h, err := os.Hostname()
	if err != nil || h == "" {
		return "openvcp"
	}
	return h
}

func metric(name string) string { return namespace + "_" + name }

const namespace = "openvcp"
