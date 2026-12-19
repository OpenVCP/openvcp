// Package cluster contains the control plane's node health model.
package cluster

import (
	"crypto/tls"
	"crypto/x509"
	"errors"
	"time"
)

type State string

const (
	Online      State = "ONLINE"
	Offline     State = "OFFLINE"
	Degraded    State = "DEGRADED"
	Maintenance State = "MAINTENANCE"
)

type Resources struct {
	VCPU        uint32 `json:"vcpu"`
	MemoryBytes uint64 `json:"memoryBytes"`
	DiskBytes   uint64 `json:"diskBytes"`
}

// Free is allocatable capacity after host reserves and committed allocations.
// ReceivedAt is stamped by the Manager, never copied from a client clock.
type Node struct {
	ID          string
	ReceivedAt  time.Time
	Maintenance bool
	Healthy     bool
	LXC         bool
	KVM         bool
	Free        Resources
}

func (n Node) StateAt(now time.Time, interval time.Duration) State {
	if n.Maintenance {
		return Maintenance
	}
	if interval <= 0 || n.ReceivedAt.IsZero() || n.ReceivedAt.After(now) {
		return Offline
	}
	missed := now.Sub(n.ReceivedAt) / interval
	if missed >= 3 {
		return Offline
	}
	if missed >= 2 || !n.Healthy {
		return Degraded
	}
	return Online
}

// ServerTLS is for an internal listener only. Its CA must be dedicated to
// enrolled compute nodes, independent of the public API trust store.
func ServerTLS(server tls.Certificate, roots *x509.CertPool) (*tls.Config, error) {
	if roots == nil || len(server.Certificate) == 0 || server.PrivateKey == nil {
		return nil, errors.New("missing cluster TLS credentials")
	}
	return &tls.Config{MinVersion: tls.VersionTLS13, Certificates: []tls.Certificate{server}, ClientAuth: tls.RequireAndVerifyClientCert, ClientCAs: roots.Clone()}, nil
}

// Identity accepts only the URI of a provisioned node in the verified leaf.
// The enrollment map is controlled by the Manager and maps URI to host ID.
func Identity(peer tls.ConnectionState, enrolled map[string]string) (string, error) {
	denied := errors.New("unrecognized compute identity")
	if !peer.HandshakeComplete || peer.Version < tls.VersionTLS13 || len(peer.VerifiedChains) == 0 || len(peer.VerifiedChains[0]) == 0 {
		return "", denied
	}
	leaf := peer.VerifiedChains[0][0]
	if len(leaf.URIs) != 1 || leaf.IsCA {
		return "", denied
	}
	id := enrolled[leaf.URIs[0].String()]
	if id == "" {
		return "", denied
	}
	return id, nil
}
