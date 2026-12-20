package heartbeat

import (
	"context"
	"crypto/tls"
	"net"
	"testing"
	"time"

	pb "github.com/OpenVCP/openvcp/control-plane/internal/clusterpb"
	"github.com/OpenVCP/openvcp/control-plane/internal/testpki"
	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials"
	"google.golang.org/grpc/status"
	"google.golang.org/grpc/test/bufconn"
)

func TestHeartbeatMTLS(t *testing.T) {
	const uri = "spiffe://openvcp.test/node/a"
	roots, issue, _ := testpki.New(t)
	planner, err := scheduler.New(map[string]string{uri: "compute-a"}, Interval)
	if err != nil {
		t.Fatal(err)
	}
	if planner.Snapshot()[0].State != cluster.Offline {
		t.Fatal("unseen node online")
	}
	srv, err := Server(issue(2, ""), roots, planner)
	if err != nil {
		t.Fatal(err)
	}
	listener := bufconn.Listen(1 << 18)
	defer srv.Stop()
	go srv.Serve(listener)
	client := func(cert ...tls.Certificate) pb.ClusterClient {
		cfg := &tls.Config{RootCAs: roots, ServerName: "manager.test", MinVersion: tls.VersionTLS13, Certificates: cert}
		conn, err := grpc.NewClient("passthrough:///manager.test", grpc.WithTransportCredentials(credentials.NewTLS(cfg)), grpc.WithContextDialer(func(ctx context.Context, _ string) (net.Conn, error) { return listener.DialContext(ctx) }))
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { conn.Close() })
		return pb.NewClusterClient(conn)
	}
	call := func(c pb.ClusterClient, r *pb.HeartbeatRequest, want codes.Code) {
		t.Helper()
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		ack, err := c.Heartbeat(ctx, r)
		if status.Code(err) != want {
			t.Fatalf("got %v want %s", err, want)
		}
		if err == nil && ack.AcceptedSequence != r.Sequence {
			t.Fatal("bad ack")
		}
	}
	r := &pb.HeartbeatRequest{Sequence: 2, Healthy: true, Lxc: true, FreeVcpu: 2, FreeMemoryBytes: 1 << 30, FreeDiskBytes: 1 << 30, VisibleCpus: 4}
	call(client(), r, codes.Unavailable)
	call(client(issue(3, uri+"-unknown")), r, codes.PermissionDenied)
	c := client(issue(4, uri))
	call(c, r, codes.OK)
	first := planner.Snapshot()[0]
	call(c, r, codes.OK)
	if first.State != cluster.Online || first.Observed.VisibleCPUs != 4 || !first.LastHeartbeat.Equal(*planner.Snapshot()[0].LastHeartbeat) {
		t.Fatal("invalid view or duplicate refreshed lease")
	}
	id, err := planner.Reserve(context.Background(), "one", scheduler.Container, cluster.Resources{VCPU: 1, MemoryBytes: 1, DiskBytes: 1})
	if err != nil || id != "compute-a" {
		t.Fatal(id, err)
	}
	r.Healthy = false
	call(c, r, codes.FailedPrecondition)
	r.Sequence = 1
	call(c, r, codes.FailedPrecondition)
	r.Sequence = 3
	call(c, r, codes.OK)
	if n := planner.Snapshot()[0]; n.State != cluster.Degraded || n.Free != nil || n.Observed != nil {
		t.Fatal("stale inventory")
	}
}
