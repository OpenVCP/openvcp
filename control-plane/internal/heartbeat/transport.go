// Package heartbeat connects certificate-enrolled compute agents to the planner.
package heartbeat

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"fmt"
	"os"
	"time"

	pb "github.com/OpenVCP/openvcp/control-plane/internal/clusterpb"
	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials"
	"google.golang.org/grpc/peer"
	"google.golang.org/grpc/status"
)

const Interval = 10 * time.Second

// Each process supplies its own certificate and the dedicated CA of its peers.
func LoadCredentials() (tls.Certificate, *x509.CertPool, error) {
	cert, err := tls.LoadX509KeyPair(os.Getenv("OPENVCP_CLUSTER_CERT"), os.Getenv("OPENVCP_CLUSTER_KEY"))
	if err != nil {
		return tls.Certificate{}, nil, fmt.Errorf("cluster certificate: %w", err)
	}
	pem, err := os.ReadFile(os.Getenv("OPENVCP_CLUSTER_CA"))
	if err != nil {
		return tls.Certificate{}, nil, fmt.Errorf("cluster CA: %w", err)
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(pem) {
		return tls.Certificate{}, nil, errors.New("invalid cluster CA")
	}
	return cert, roots, nil
}

type service struct {
	pb.UnimplementedClusterServer
	planner *scheduler.Planner
}

func Server(cert tls.Certificate, roots *x509.CertPool, planner *scheduler.Planner) (*grpc.Server, error) {
	cfg, err := cluster.ServerTLS(cert, roots)
	if err != nil {
		return nil, err
	}
	srv := grpc.NewServer(grpc.Creds(credentials.NewTLS(cfg)), grpc.MaxRecvMsgSize(4096), grpc.MaxConcurrentStreams(16), grpc.ConnectionTimeout(5*time.Second))
	pb.RegisterClusterServer(srv, &service{planner: planner})
	return srv, nil
}

func (s *service) Heartbeat(ctx context.Context, r *pb.HeartbeatRequest) (*pb.HeartbeatResponse, error) {
	remote, ok := peer.FromContext(ctx)
	if !ok {
		return nil, status.Error(codes.Unauthenticated, "missing peer")
	}
	info, ok := remote.AuthInfo.(credentials.TLSInfo)
	if !ok {
		return nil, status.Error(codes.Unauthenticated, "missing TLS")
	}
	// Recheck expiry even on a long-lived HTTP/2 connection.
	now := time.Now()
	for _, cert := range info.State.PeerCertificates {
		if now.Before(cert.NotBefore) || !now.Before(cert.NotAfter) {
			return nil, status.Error(codes.Unauthenticated, "invalid certificate lifetime")
		}
	}
	report := scheduler.Report{
		Observed: scheduler.Measurements{VisibleCPUs: r.VisibleCpus, AvailableMemoryBytes: r.AvailableMemoryBytes, AvailableDiskBytes: r.AvailableDiskBytes},
		Sequence: r.Sequence, Healthy: r.Healthy, LXC: r.Lxc, KVM: r.Kvm, Free: cluster.Resources{VCPU: r.FreeVcpu, MemoryBytes: r.FreeMemoryBytes, DiskBytes: r.FreeDiskBytes}}
	err := s.planner.Heartbeat(info.State, report)
	switch {
	case errors.Is(err, scheduler.ErrSequence):
		return nil, status.Error(codes.FailedPrecondition, "stale or conflicting heartbeat")
	case err != nil:
		return nil, status.Error(codes.PermissionDenied, "node not enrolled")
	}
	return &pb.HeartbeatResponse{AcceptedSequence: r.Sequence}, nil
}
