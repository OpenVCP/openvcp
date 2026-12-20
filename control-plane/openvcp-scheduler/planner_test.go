package scheduler

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"net/url"
	"strconv"
	"sync"
	"testing"
	"time"

	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
)

func onlinePlanner(t *testing.T) (*Planner, tls.ConnectionState, cluster.Resources, *time.Time) {
	t.Helper()
	uri, err := url.Parse("spiffe://openvcp.test/node/a")
	if err != nil {
		t.Fatal(err)
	}
	p, err := New(map[string]string{uri.String(): "a"}, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	clock := time.Now()
	p.now = func() time.Time { return clock }
	peer := tls.ConnectionState{HandshakeComplete: true, Version: tls.VersionTLS13, VerifiedChains: [][]*x509.Certificate{{{URIs: []*url.URL{uri}}}}}
	need := cluster.Resources{VCPU: 1, MemoryBytes: 1 << 30, DiskBytes: 1 << 30}
	if err := p.Heartbeat(peer, Report{Sequence: 1, Healthy: true, LXC: true, KVM: true, Free: need}); err != nil {
		t.Fatal(err)
	}
	return p, peer, need, &clock
}

func TestHeartbeatAndConcurrentReservations(t *testing.T) {
	ctx := context.Background()
	p, peer, need, clock := onlinePlanner(t)
	report := Report{Sequence: 1, Healthy: true, LXC: true, KVM: true, Free: need}
	if p.Heartbeat(tls.ConnectionState{}, report) == nil {
		t.Fatal("missing identity accepted")
	}
	if err := p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	*clock = clock.Add(4 * time.Second)
	if err := p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Reserve(ctx, "stale", Container, need); err != ErrCapacity {
		t.Fatal("duplicate refreshed state")
	}
	if err := p.SetMaintenance("a", true); err != nil {
		t.Fatal(err)
	}
	report.Sequence++
	if err := p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Reserve(ctx, "maintenance", Container, need); err != ErrCapacity {
		t.Fatal("heartbeat cleared maintenance")
	}
	if err := p.SetMaintenance("a", false); err != nil {
		t.Fatal(err)
	}
	successes := make(chan string, 16)
	var wg sync.WaitGroup
	for i := range 16 {
		wg.Go(func() {
			key := strconv.Itoa(i)
			if _, err := p.Reserve(ctx, key, Container, need); err == nil {
				successes <- key
			} else if err != ErrCapacity {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if len(successes) != 1 {
		t.Fatalf("got %d allocations", len(successes))
	}
	winner := <-successes
	if id, err := p.Reserve(ctx, winner, Container, need); id != "a" || err != nil {
		t.Fatal("retry", id, err)
	}
	if _, err := p.Reserve(ctx, winner, VM, need); err != ErrConflict {
		t.Fatal("conflicting key")
	}
	report.Free.VCPU = 0
	if p.Heartbeat(peer, report) != ErrSequence {
		t.Fatal("same sequence altered state")
	}
	report.Sequence++
	if err := p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Reserve(ctx, "another", Container, need); err != ErrCapacity {
		t.Fatal("resource underflow")
	}
	if err := p.Release(ctx, winner); err != nil {
		t.Fatal(err)
	}
	if err := p.Release(ctx, winner); err != nil {
		t.Fatal(err)
	}
	report.Sequence++
	report.Free = need
	if err := p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Reserve(ctx, "another", Container, need); err != nil {
		t.Fatal(err)
	}
}

type fakeReservationStore struct {
	rows    []Reservation
	saved   []Reservation
	deleted []string
	saveErr error
	delErr  error
	loadErr error
}

func (s *fakeReservationStore) Load(context.Context) ([]Reservation, error) { return s.rows, s.loadErr }
func (s *fakeReservationStore) Save(_ context.Context, r Reservation) error {
	if s.saveErr != nil {
		return s.saveErr
	}
	s.saved = append(s.saved, r)
	return nil
}
func (s *fakeReservationStore) Delete(_ context.Context, key string) error {
	if s.delErr != nil {
		return s.delErr
	}
	s.deleted = append(s.deleted, key)
	return nil
}

func TestReservationStore(t *testing.T) {
	ctx := context.Background()
	p, _, need, _ := onlinePlanner(t)

	// A failed durable write fails the reservation: nothing is handed out.
	down := errors.New("store down")
	p.UseStore(&fakeReservationStore{saveErr: down})
	if _, err := p.Reserve(ctx, "k1", VM, need); !errors.Is(err, down) {
		t.Fatal(err)
	}
	if len(p.pending) != 0 {
		t.Fatal("pending after failed save")
	}

	store := &fakeReservationStore{}
	p.UseStore(store)
	id, err := p.Reserve(ctx, "k1", VM, need)
	if err != nil || id != "a" {
		t.Fatal(id, err)
	}
	if len(store.saved) != 1 || store.saved[0] != (Reservation{Key: "k1", Node: "a", Kind: VM, Need: need}) {
		t.Fatal(store.saved)
	}
	// An identical replay is served from memory without a second write.
	if id, err = p.Reserve(ctx, "k1", VM, need); err != nil || id != "a" || len(store.saved) != 1 {
		t.Fatal(id, err, store.saved)
	}
	if _, err = p.Reserve(ctx, "k1", Container, need); err != ErrConflict {
		t.Fatal(err)
	}
	if err = p.Release(ctx, "k1"); err != nil {
		t.Fatal(err)
	}
	if len(store.deleted) != 1 || store.deleted[0] != "k1" {
		t.Fatal(store.deleted)
	}
	if err = p.Release(ctx, "k1"); err != nil || len(store.deleted) != 1 {
		t.Fatal("idempotent release", err)
	}

	// A failed delete keeps the reservation: capacity is not double-counted.
	store.delErr = down
	if _, err = p.Reserve(ctx, "k2", VM, need); err != nil {
		t.Fatal(err)
	}
	if err = p.Release(ctx, "k2"); !errors.Is(err, down) {
		t.Fatal(err)
	}
	if len(p.pending) != 1 {
		t.Fatal("reservation dropped on failed delete")
	}
}

func TestReservationRestore(t *testing.T) {
	ctx := context.Background()
	need := cluster.Resources{VCPU: 1, MemoryBytes: 1 << 30, DiskBytes: 1 << 30}
	p, _, _, _ := onlinePlanner(t)
	p.UseStore(&fakeReservationStore{rows: []Reservation{
		{Key: "keep", Node: "a", Kind: VM, Need: need},
		{Key: "ghost", Node: "missing", Kind: VM, Need: need},
		{Key: "", Node: "a", Kind: VM, Need: need},
		{Key: "badkind", Node: "a", Kind: Kind("kvm"), Need: need},
		{Key: "zero", Node: "a", Kind: VM, Need: cluster.Resources{}},
	}})
	if err := p.Restore(ctx); err != nil {
		t.Fatal(err)
	}
	if len(p.pending) != 1 {
		t.Fatal(p.pending)
	}
	// The restored placement still consumes capacity on its node.
	if _, err := p.Reserve(ctx, "second", VM, need); err != ErrCapacity {
		t.Fatal(err)
	}
	// An identical replay of the restored key resolves without a new write.
	if id, err := p.Reserve(ctx, "keep", VM, need); err != nil || id != "a" {
		t.Fatal(id, err)
	}

	p2, _, _, _ := onlinePlanner(t)
	p2.UseStore(&fakeReservationStore{loadErr: errors.New("db down")})
	if err := p2.Restore(ctx); err == nil {
		t.Fatal("load error swallowed")
	}
	p3, _, _, _ := onlinePlanner(t)
	if err := p3.Restore(ctx); err != nil {
		t.Fatal("nil store restore", err)
	}
}
