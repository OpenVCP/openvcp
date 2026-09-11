// Package collector gathers metrics for every OpenVCP resource type from the
// local Incus engine (host, instances, storage pools, volumes, networks,
// images) plus host OS statistics, and exposes them as Prometheus metrics.
package collector

import (
	"fmt"
	"log"
	"strings"
	"time"

	client "github.com/lxc/incus/v6/client"
	"github.com/lxc/incus/v6/shared/api"
	"github.com/prometheus/client_golang/prometheus"
)

// Collector owns the Incus connection, the Prometheus registry and the cached
// resource snapshot used both by Prometheus and the JSON/OTLP views.
type Collector struct {
	incus        client.InstanceServer
	registry     *prometheus.Registry
	up           prometheus.Gauge
	scrapeErrors prometheus.Counter

	hostInfo      *api.Server
	hostResources *api.Resources
	instances     []api.Instance
	instanceState map[string]*api.InstanceState
	storagePools  []api.StoragePool
	poolUsage     map[string]int64
	poolTotal     map[string]int64
	volumes       []VolumeMetric
	networks      []api.Network
	images        []api.Image
	collectedAt   time.Time
}

// VolumeMetric pairs a storage volume with the pool that hosts it.
type VolumeMetric struct {
	Pool        string
	Name        string
	ContentType string
	SizeBytes   int64
}

// New connects to the local Incus daemon over the unix socket and builds the
// Prometheus registry with all collectors.
func New(socketPath string) (*Collector, error) {
	srv, err := client.ConnectIncusUnix(socketPath, &client.ConnectionArgs{})
	if err != nil {
		return nil, err
	}

	c := &Collector{
		incus:         srv,
		registry:      prometheus.NewRegistry(),
		instanceState: make(map[string]*api.InstanceState),
		up: prometheus.NewGauge(prometheus.GaugeOpts{
			Name: metric("agent_up"),
			Help: "1 if the OpenVCP agent is running and scraping successfully.",
		}),
		scrapeErrors: prometheus.NewCounter(prometheus.CounterOpts{
			Name: metric("agent_scrape_errors_total"),
			Help: "Total number of errors encountered while collecting metrics.",
		}),
	}

	c.registry.MustRegister(c.up, c.scrapeErrors)
	c.registry.MustRegister(IncusCollector{c})
	return c, nil
}

// connectHost ensures a live connection, reconnecting if the daemon restarted.
func (c *Collector) connectHost() error {
	_, _, err := c.incus.GetServer()
	if err != nil {
		srv, cerr := client.ConnectIncusUnix("/var/lib/incus/unix.socket", &client.ConnectionArgs{})
		if cerr != nil {
			return cerr
		}
		c.incus = srv
	}
	return nil
}

// Registry returns the Prometheus registry used by the HTTP endpoint.
func (c *Collector) Registry() *prometheus.Registry { return c.registry }

// CollectedAt returns the timestamp of the last successful collection.
func (c *Collector) CollectedAt() time.Time { return c.collectedAt }

// SnapshotResources returns the cached host resource snapshot.
func (c *Collector) SnapshotResources() *api.Resources { return c.hostResources }

// SnapshotInstances returns the cached instance list.
func (c *Collector) SnapshotInstances() []api.Instance { return c.instances }

// SnapshotStates returns the cached per-instance state map.
func (c *Collector) SnapshotStates() map[string]*api.InstanceState { return c.instanceState }

// SnapshotPools returns the cached storage pool list.
func (c *Collector) SnapshotPools() []api.StoragePool { return c.storagePools }

// SnapshotVolumes returns the cached volume list.
func (c *Collector) SnapshotVolumes() []VolumeMetric { return c.volumes }

// SnapshotPoolUsage returns the cached storage pool usage (bytes).
func (c *Collector) SnapshotPoolUsage() map[string]int64 { return c.poolUsage }

// SnapshotPoolTotal returns the cached storage pool total capacity (bytes).
func (c *Collector) SnapshotPoolTotal() map[string]int64 { return c.poolTotal }

// SnapshotNetworks returns the cached network list.
func (c *Collector) SnapshotNetworks() []api.Network { return c.networks }

// SnapshotImages returns the cached image list.
func (c *Collector) SnapshotImages() []api.Image { return c.images }

// Collect refreshes the in-memory snapshot of every resource from Incus and
// updates health gauges. It is resilient: a failing resource category is
// reported on the scrape-error counter but does not abort the others.
func (c *Collector) Collect() error {
	if err := c.connectHost(); err != nil {
		c.scrapeErrors.Inc()
		return err
	}

	c.collectHost()
	c.collectInstances()
	c.collectStorage()
	c.collectNetworks()
	c.collectImages()

	c.collectedAt = time.Now()
	c.up.Set(1)
	return nil
}

func (c *Collector) collectHost() {
	hostInfo, _, err := c.incus.GetServer()
	if err == nil {
		c.hostInfo = hostInfo
	}
	res, err := c.incus.GetServerResources()
	if err == nil {
		c.hostResources = res
	}
}

func (c *Collector) collectInstances() {
	instances, err := c.incus.GetInstances(api.InstanceTypeAny)
	if err != nil {
		c.scrapeErrors.Inc()
		log.Printf("collector: instances: %v", err)
		instances = nil
	}
	c.instances = instances

	states := make(map[string]*api.InstanceState, len(instances))
	for _, inst := range instances {
		st, _, err := c.incus.GetInstanceState(inst.Name)
		if err != nil {
			continue
		}
		states[inst.Name] = st
	}
	c.instanceState = states
}

func (c *Collector) collectStorage() {
	pools, err := c.incus.GetStoragePools()
	if err != nil {
		c.scrapeErrors.Inc()
		log.Printf("collector: storage pools: %v", err)
		pools = nil
	}
	c.storagePools = pools

	usage := map[string]int64{}
	total := map[string]int64{}
	for _, pool := range pools {
		res, err := c.incus.GetStoragePoolResources(pool.Name)
		if err != nil {
			continue
		}
		usage[pool.Name] = int64(res.Space.Used)
		total[pool.Name] = int64(res.Space.Total)
	}
	c.poolUsage = usage
	c.poolTotal = total

	var volumes []VolumeMetric
	for _, pool := range pools {
		vs, err := c.incus.GetStoragePoolVolumes(pool.Name)
		if err != nil {
			continue
		}
		for _, v := range vs {
			volumes = append(volumes, VolumeMetric{
				Pool:        pool.Name,
				Name:        v.Name,
				ContentType: v.ContentType,
				SizeBytes:   parseSize(v.Config["size"]),
			})
		}
	}
	c.volumes = volumes
}

// parseSize converts a size string like "10GiB" or "512MB" into bytes.
func parseSize(s string) int64 {
	if s == "" {
		return 0
	}
	var v float64
	var unit string
	if _, err := fmt.Sscanf(s, "%f%s", &v, &unit); err != nil {
		return 0
	}
	mult := map[string]float64{
		"B": 1, "kB": 1e3, "MB": 1e6, "GB": 1e9, "TB": 1e12,
		"KiB": 1 << 10, "MiB": 1 << 20, "GiB": 1 << 30, "TiB": 1 << 40,
	}[strings.ToUpper(unit)]
	return int64(v * mult)
}

func (c *Collector) collectNetworks() {
	nets, err := c.incus.GetNetworks()
	if err != nil {
		c.scrapeErrors.Inc()
		log.Printf("collector: networks: %v", err)
		nets = nil
	}
	c.networks = nets
}

func (c *Collector) collectImages() {
	imgs, err := c.incus.GetImages()
	if err != nil {
		c.scrapeErrors.Inc()
		log.Printf("collector: images: %v", err)
		imgs = nil
	}
	c.images = imgs
}
