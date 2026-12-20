// Package scheduler computes placement proposals, without mutating inventory.
package scheduler

import (
	"errors"
	"time"

	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
)

type Kind string

const (
	Container Kind = "lxc"
	VM        Kind = "qemu"
)

var (
	ErrRequest   = errors.New("invalid placement request")
	ErrInventory = errors.New("invalid or duplicate node identity")
	ErrCapacity  = errors.New("no eligible compute node")
)

// Select picks the eligible node with most remaining memory, then CPU,
// disk, and stable identity. The caller must reserve atomically before use.
func Select(nodes []cluster.Node, now time.Time, interval time.Duration, kind Kind, need cluster.Resources) (string, error) {
	if (kind != Container && kind != VM) || need.VCPU == 0 || need.MemoryBytes == 0 || need.DiskBytes == 0 || interval <= 0 || now.IsZero() {
		return "", ErrRequest
	}
	seen := make(map[string]bool, len(nodes))
	var best cluster.Node
	for _, n := range nodes {
		if n.ID == "" || seen[n.ID] {
			return "", ErrInventory
		}
		seen[n.ID] = true
		if n.StateAt(now, interval) != cluster.Online || (kind == Container && !n.LXC) || (kind == VM && !n.KVM) {
			continue
		}
		f := n.Free
		if f.VCPU < need.VCPU || f.MemoryBytes < need.MemoryBytes || f.DiskBytes < need.DiskBytes {
			continue
		}
		if best.ID == "" || prefer(n, best) {
			best = n
		}
	}
	if best.ID == "" {
		return "", ErrCapacity
	}
	return best.ID, nil
}

func prefer(a, b cluster.Node) bool {
	if a.Free.MemoryBytes != b.Free.MemoryBytes {
		return a.Free.MemoryBytes > b.Free.MemoryBytes
	}
	if a.Free.VCPU != b.Free.VCPU {
		return a.Free.VCPU > b.Free.VCPU
	}
	if a.Free.DiskBytes != b.Free.DiskBytes {
		return a.Free.DiskBytes > b.Free.DiskBytes
	}
	return a.ID < b.ID
}
