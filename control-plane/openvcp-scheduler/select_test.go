package scheduler

import (
	cluster "github.com/rsdenck/openvcp/control-plane/openvcp-cluster"
	"testing"
	"time"
)

func TestSelect(t *testing.T) {
	now := time.Now()
	need := cluster.Resources{VCPU: 2, MemoryBytes: 1 << 30, DiskBytes: 4 << 30}
	a := cluster.Node{ID: "a", ReceivedAt: now, Healthy: true, LXC: true, Free: need}
	b := a
	b.ID = "b"
	b.KVM = true
	check := func(nodes []cluster.Node, kind Kind, want string, wantErr error) {
		t.Helper()
		id, err := Select(nodes, now, time.Second, kind, need)
		if id != want || err != wantErr {
			t.Fatalf("got %q %v want %q %v", id, err, want, wantErr)
		}
	}
	check([]cluster.Node{b, a}, Container, "a", nil)
	check([]cluster.Node{a, b}, VM, "b", nil)
	check([]cluster.Node{b, b}, VM, "", ErrInventory)
	check([]cluster.Node{a}, VM, "", ErrCapacity)
	check([]cluster.Node{a}, "unknown", "", ErrRequest)
	b.Free.MemoryBytes++
	check([]cluster.Node{a, b}, Container, "b", nil)
	for _, change := range []func(*cluster.Node){
		func(n *cluster.Node) { n.Free.VCPU-- },
		func(n *cluster.Node) { n.Free.MemoryBytes = 0 },
		func(n *cluster.Node) { n.Free.DiskBytes-- },
		func(n *cluster.Node) { n.Maintenance = true },
		func(n *cluster.Node) { n.Healthy = false },
		func(n *cluster.Node) { n.ReceivedAt = now.Add(-2 * time.Second) },
		func(n *cluster.Node) { n.ReceivedAt = now.Add(-3 * time.Second) },
		func(n *cluster.Node) { n.ReceivedAt = now.Add(time.Second) },
	} {
		stale := b
		change(&stale)
		check([]cluster.Node{stale}, VM, "", ErrCapacity)
	}
}
