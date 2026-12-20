package scheduler

import (
	"crypto/tls"
	"crypto/x509"
	"net/url"
	"strconv"
	"sync"
	"testing"
	"time"

	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
)

func TestHeartbeatAndConcurrentReservations(t *testing.T) {
	uri, err := url.Parse("spiffe://openvcp.test/node/a")
	if err != nil {
		t.Fatal(err)
	}
	p, err := New(map[string]string{uri.String(): "a"}, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	p.now = func() time.Time { return now }
	peer := tls.ConnectionState{HandshakeComplete: true, Version: tls.VersionTLS13, VerifiedChains: [][]*x509.Certificate{{{URIs: []*url.URL{uri}}}}}
	need := cluster.Resources{VCPU: 1, MemoryBytes: 1 << 30, DiskBytes: 1 << 30}
	report := Report{Sequence: 1, Healthy: true, LXC: true, Free: need}
	if p.Heartbeat(tls.ConnectionState{}, report) == nil {
		t.Fatal("missing identity accepted")
	}
	if err = p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	now = now.Add(4 * time.Second)
	if err = p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err = p.Reserve("stale", Container, need); err != ErrCapacity {
		t.Fatal("duplicate refreshed state")
	}
	if err = p.SetMaintenance("a", true); err != nil {
		t.Fatal(err)
	}
	report.Sequence++
	if err = p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err = p.Reserve("maintenance", Container, need); err != ErrCapacity {
		t.Fatal("heartbeat cleared maintenance")
	}
	if err = p.SetMaintenance("a", false); err != nil {
		t.Fatal(err)
	}
	successes := make(chan string, 16)
	var wg sync.WaitGroup
	for i := range 16 {
		wg.Go(func() {
			key := strconv.Itoa(i)
			if _, err := p.Reserve(key, Container, need); err == nil {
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
	if id, err := p.Reserve(winner, Container, need); id != "a" || err != nil {
		t.Fatal("retry", id, err)
	}
	if _, err := p.Reserve(winner, VM, need); err != ErrConflict {
		t.Fatal("conflicting key")
	}
	report.Free.VCPU = 0
	if p.Heartbeat(peer, report) != ErrSequence {
		t.Fatal("same sequence altered state")
	}
	report.Sequence++
	if err = p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err = p.Reserve("another", Container, need); err != ErrCapacity {
		t.Fatal("resource underflow")
	}
	p.Release(winner)
	p.Release(winner)
	report.Sequence++
	report.Free = need
	if err = p.Heartbeat(peer, report); err != nil {
		t.Fatal(err)
	}
	if _, err = p.Reserve("another", Container, need); err != nil {
		t.Fatal(err)
	}
}
