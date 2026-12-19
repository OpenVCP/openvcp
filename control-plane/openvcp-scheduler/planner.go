package scheduler

import (
	"crypto/tls"
	"errors"
	"maps"
	"slices"
	"sync"
	"time"

	cluster "github.com/rsdenck/openvcp/control-plane/openvcp-cluster"
)

var (
	ErrSequence = errors.New("stale or conflicting heartbeat")
	ErrConflict = errors.New("reservation key already used for a different placement")
)

// Measurements describe the OS, not allocatable capacity.
type Measurements struct {
	VisibleCPUs          uint32 `json:"visibleCPUs"`
	AvailableMemoryBytes uint64 `json:"availableMemoryBytes"`
	AvailableDiskBytes   uint64 `json:"availableDiskBytes"`
}

type Report struct {
	Observed Measurements
	Sequence uint64
	Healthy  bool
	LXC      bool
	KVM      bool
	Free     cluster.Resources
}

type reservation struct {
	node      string
	kind      Kind
	resources cluster.Resources
}

// Planner serializes provisional scheduling within one Manager. The enrollment
// allowlist is immutable. Reservations are not durable authorization to launch.
type Planner struct {
	mu       sync.Mutex
	now      func() time.Time
	interval time.Duration
	enrolled map[string]string
	reports  map[string]Report
	nodes    map[string]cluster.Node
	pending  map[string]reservation
}

func New(enrolled map[string]string, interval time.Duration) (*Planner, error) {
	if interval <= 0 {
		return nil, ErrRequest
	}
	p := &Planner{now: time.Now, interval: interval, enrolled: maps.Clone(enrolled), reports: make(map[string]Report), nodes: make(map[string]cluster.Node), pending: make(map[string]reservation)}
	for uri, id := range enrolled {
		if _, exists := p.nodes[id]; exists || id == "" || uri == "" {
			return nil, ErrInventory
		}
		p.nodes[id] = cluster.Node{ID: id}
	}
	return p, nil
}

func (p *Planner) Heartbeat(peer tls.ConnectionState, report Report) error {
	id, err := cluster.Identity(peer, p.enrolled)
	if err != nil {
		return err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	last := p.reports[id]
	if report.Sequence == 0 || report.Sequence < last.Sequence {
		return ErrSequence
	}
	if report.Sequence == last.Sequence {
		if report != last {
			return ErrSequence
		}
		// A retry must not extend the previous liveness deadline.
		return nil
	}
	p.reports[id] = report
	p.nodes[id] = cluster.Node{ID: id, ReceivedAt: p.now(), Healthy: report.Healthy, LXC: report.LXC, KVM: report.KVM, Free: report.Free, Maintenance: p.nodes[id].Maintenance}
	return nil
}

func (p *Planner) SetMaintenance(id string, enabled bool) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	n, found := p.nodes[id]
	if !found {
		return ErrInventory
	}
	n.Maintenance = enabled
	p.nodes[id] = n
	return nil
}

func (p *Planner) Reserve(key string, kind Kind, need cluster.Resources) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if key == "" || len(key) > 128 {
		return "", ErrRequest
	}
	if prev, found := p.pending[key]; found {
		if prev.kind != kind || prev.resources != need {
			return "", ErrConflict
		}
		return prev.node, nil
	}
	candidates := maps.Clone(p.nodes)
	for _, r := range p.pending {
		n := candidates[r.node]
		free := &n.Free
		// A later heartbeat may report less capacity than pending allocations.
		if free.VCPU < r.resources.VCPU || free.MemoryBytes < r.resources.MemoryBytes || free.DiskBytes < r.resources.DiskBytes {
			n.Free = cluster.Resources{}
		} else {
			free.VCPU -= r.resources.VCPU
			free.MemoryBytes -= r.resources.MemoryBytes
			free.DiskBytes -= r.resources.DiskBytes
		}
		candidates[r.node] = n
	}
	id, err := Select(slices.Collect(maps.Values(candidates)), p.now(), p.interval, kind, need)
	if err != nil {
		return "", err
	}
	p.pending[key] = reservation{id, kind, need}
	return id, nil
}

// Release cancels a pending placement. After launch, call only once a fresh
// heartbeat accounts for that workload's resource consumption.
func (p *Planner) Release(key string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	delete(p.pending, key)
}

// Status is a read-only view of the last report, before pending reservations.
type Status struct {
	Observed      *Measurements      `json:"observed,omitempty"`
	ID            string             `json:"id"`
	State         cluster.State      `json:"state"`
	LastHeartbeat *time.Time         `json:"lastHeartbeat,omitempty"`
	LXC           bool               `json:"lxc"`
	KVM           bool               `json:"kvm"`
	Free          *cluster.Resources `json:"reportedFree,omitempty"`
}

func (p *Planner) Snapshot() []Status {
	p.mu.Lock()
	defer p.mu.Unlock()
	now := p.now()
	result := make([]Status, 0, len(p.nodes))
	for _, id := range slices.Sorted(maps.Keys(p.nodes)) {
		n := p.nodes[id]
		view := Status{ID: id, State: n.StateAt(now, p.interval)}
		if !n.ReceivedAt.IsZero() {
			view.LastHeartbeat = &n.ReceivedAt
		}
		if view.State == cluster.Online {
			view.LXC = n.LXC
			view.KVM = n.KVM
			view.Free = &n.Free
			observed := p.reports[id].Observed
			if observed.VisibleCPUs > 0 {
				view.Observed = &observed
			}
		}
		result = append(result, view)
	}
	return result
}
