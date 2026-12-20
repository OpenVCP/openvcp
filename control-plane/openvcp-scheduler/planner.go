package scheduler

import (
	"context"
	"crypto/tls"
	"errors"
	"maps"
	"slices"
	"sync"
	"time"

	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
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

// Reservation is one pending placement, durable when a store is wired.
type Reservation struct {
	Key  string
	Node string
	Kind Kind
	Need cluster.Resources
}

// ReservationStore persists pending placements across Manager restarts. Save
// runs before a proposal is handed out: a failed write fails the reservation.
// Delete runs before the in-memory copy is dropped: a failed delete keeps the
// reservation, because over-reserving is safer than double allocation.
type ReservationStore interface {
	Load(context.Context) ([]Reservation, error)
	Save(context.Context, Reservation) error
	Delete(context.Context, string) error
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
	pending  map[string]Reservation
	store    ReservationStore
}

func New(enrolled map[string]string, interval time.Duration) (*Planner, error) {
	if interval <= 0 {
		return nil, ErrRequest
	}
	p := &Planner{now: time.Now, interval: interval, enrolled: maps.Clone(enrolled), reports: make(map[string]Report), nodes: make(map[string]cluster.Node), pending: make(map[string]Reservation)}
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

// UseStore wires the durable reservation store. The Manager calls it once at
// startup, before the planner serves heartbeats or proposals.
func (p *Planner) UseStore(store ReservationStore) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.store = store
}

// Restore reloads durable placements at startup. Rows for nodes outside the
// enrollment, invalid payloads or duplicate keys are skipped; they cannot
// receive work and stay untouched for review.
func (p *Planner) Restore(ctx context.Context) error {
	if p.store == nil {
		return nil
	}
	rows, err := p.store.Load(ctx)
	if err != nil {
		return err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, r := range rows {
		if r.Key == "" || len(r.Key) > 128 || (r.Kind != Container && r.Kind != VM) || r.Need.VCPU == 0 || r.Need.MemoryBytes == 0 || r.Need.DiskBytes == 0 {
			continue
		}
		if _, ok := p.nodes[r.Node]; !ok {
			continue
		}
		if _, dup := p.pending[r.Key]; dup {
			continue
		}
		p.pending[r.Key] = r
	}
	return nil
}

func (p *Planner) Reserve(ctx context.Context, key string, kind Kind, need cluster.Resources) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if key == "" || len(key) > 128 {
		return "", ErrRequest
	}
	if prev, found := p.pending[key]; found {
		if prev.Kind != kind || prev.Need != need {
			return "", ErrConflict
		}
		return prev.Node, nil
	}
	candidates := maps.Clone(p.nodes)
	for _, r := range p.pending {
		n := candidates[r.Node]
		free := &n.Free
		// A later heartbeat may report less capacity than pending allocations.
		if free.VCPU < r.Need.VCPU || free.MemoryBytes < r.Need.MemoryBytes || free.DiskBytes < r.Need.DiskBytes {
			n.Free = cluster.Resources{}
		} else {
			free.VCPU -= r.Need.VCPU
			free.MemoryBytes -= r.Need.MemoryBytes
			free.DiskBytes -= r.Need.DiskBytes
		}
		candidates[r.Node] = n
	}
	id, err := Select(slices.Collect(maps.Values(candidates)), p.now(), p.interval, kind, need)
	if err != nil {
		return "", err
	}
	if p.store != nil {
		// The durable write happens before the placement is handed out.
		if err := p.store.Save(ctx, Reservation{Key: key, Node: id, Kind: kind, Need: need}); err != nil {
			return "", err
		}
	}
	p.pending[key] = Reservation{Key: key, Node: id, Kind: kind, Need: need}
	return id, nil
}

// Release cancels a pending placement. After launch, call only once a fresh
// heartbeat accounts for that workload's resource consumption.
func (p *Planner) Release(ctx context.Context, key string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if _, found := p.pending[key]; !found {
		return nil
	}
	if p.store != nil {
		if err := p.store.Delete(ctx, key); err != nil {
			return err
		}
	}
	delete(p.pending, key)
	return nil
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
