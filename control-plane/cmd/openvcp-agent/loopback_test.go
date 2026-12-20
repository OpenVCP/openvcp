package main

import (
	"context"
	"crypto/x509"
	"encoding/pem"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/OpenVCP/openvcp/control-plane/internal/heartbeat"
	"github.com/OpenVCP/openvcp/control-plane/internal/testpki"
	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
)

func TestLoopback(t *testing.T) {
	if os.Getenv("OPENVCP_TEST_LOOPBACK") != "1" {
		t.Skip("requires local TCP")
	}
	const uri = "spiffe://openvcp.test/node/agent"
	roots, issue, ca := testpki.New(t)
	p, err := scheduler.New(map[string]string{uri: "agent"}, heartbeat.Interval)
	if err != nil {
		t.Fatal(err)
	}
	server, err := heartbeat.Server(issue(2, ""), roots, p)
	if err != nil {
		t.Fatal(err)
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer server.Stop()
	go server.Serve(l)
	dir := t.TempDir()
	t.Setenv("OPENVCP_AGENT_STATE", dir)
	t.Setenv("OPENVCP_STORAGE_PATH", dir)
	t.Setenv("OPENVCP_MANAGER_ADDRESS", l.Addr().String())
	write := func(name, kind string, data []byte) {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, pem.EncodeToMemory(&pem.Block{Type: kind, Bytes: data}), 0600); err != nil {
			t.Fatal(err)
		}
		t.Setenv(name, path)
	}
	client := issue(3, uri)
	key, err := x509.MarshalPKCS8PrivateKey(client.PrivateKey)
	if err != nil {
		t.Fatal(err)
	}
	write("OPENVCP_CLUSTER_CA", "CERTIFICATE", ca)
	write("OPENVCP_CLUSTER_CERT", "CERTIFICATE", client.Certificate[0])
	write("OPENVCP_CLUSTER_KEY", "PRIVATE KEY", key)
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	stopped := make(chan error, 1)
	go func() { stopped <- run(ctx) }()
	for {
		select {
		case err := <-stopped:
			t.Fatal("agent stopped before heartbeat", err)
		case <-time.After(20 * time.Millisecond):
			view := p.Snapshot()[0]
			if view.State != cluster.Online {
				continue
			}
			cancel()
			if err := <-stopped; err != nil {
				t.Fatal(err)
			}
			if view.Observed == nil || view.Observed.VisibleCPUs == 0 || view.KVM != machineAccess() || view.LXC {
				t.Fatal(view)
			}
			return
		}
	}
}
