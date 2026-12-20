package main

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/OpenVCP/openvcp/control-plane/internal/heartbeat"
	"github.com/OpenVCP/openvcp/control-plane/internal/postgres"
	cluster "github.com/OpenVCP/openvcp/control-plane/openvcp-cluster"
	scheduler "github.com/OpenVCP/openvcp/control-plane/openvcp-scheduler"
	"google.golang.org/grpc"
)

type clusterListener struct {
	planner  *scheduler.Planner
	server   *grpc.Server
	listener net.Listener
}

func enrollment(data []byte) (map[string]string, error) {
	var entries []struct{ URI, ID string }
	if err := json.Unmarshal(data, &entries); err != nil || len(entries) == 0 {
		return nil, errors.New("empty or invalid enrollment file")
	}
	enrolled := make(map[string]string, len(entries))
	for _, entry := range entries {
		uri, err := url.Parse(entry.URI)
		if err != nil || uri.Scheme != "spiffe" || uri.Host == "" || uri.User != nil || uri.Port() != "" || uri.RawQuery != "" || uri.Fragment != "" || uri.Path == "" || uri.String() != entry.URI || strings.TrimSpace(entry.ID) == "" || entry.ID != strings.TrimSpace(entry.ID) || len(entry.ID) > 128 || enrolled[entry.URI] != "" {
			return nil, errors.New("invalid or duplicate node enrollment")
		}
		enrolled[entry.URI] = entry.ID
	}
	return enrolled, nil
}

// reservationStore adapts the durable SQL reservation layer to the planner.
type reservationStore struct{ store postgres.Store }

func (s reservationStore) Load(ctx context.Context) ([]scheduler.Reservation, error) {
	rows, err := s.store.ClusterLoad(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]scheduler.Reservation, 0, len(rows))
	for _, r := range rows {
		out = append(out, scheduler.Reservation{
			Key: r.Key, Node: r.Node, Kind: scheduler.Kind(r.Kind),
			Need: cluster.Resources{VCPU: r.VCPU, MemoryBytes: r.MemoryBytes, DiskBytes: r.DiskBytes},
		})
	}
	return out, nil
}

func (s reservationStore) Save(ctx context.Context, r scheduler.Reservation) error {
	ok, err := s.store.ClusterReserve(ctx, postgres.ClusterReservation{
		Key: r.Key, Node: r.Node, Kind: string(r.Kind),
		VCPU: r.Need.VCPU, MemoryBytes: r.Need.MemoryBytes, DiskBytes: r.Need.DiskBytes,
	})
	if err != nil {
		return err
	}
	if !ok {
		return errors.New("reservation conflict")
	}
	return nil
}

func (s reservationStore) Delete(ctx context.Context, key string) error {
	_, err := s.store.ClusterRelease(ctx, key)
	return err
}

func configureCluster(ctx context.Context, store postgres.Store) (*clusterListener, error) {
	address := os.Getenv("OPENVCP_CLUSTER_LISTEN")
	if address == "" {
		return nil, nil
	}
	host, _, err := net.SplitHostPort(address)
	ip := net.ParseIP(host)
	if err != nil || ip == nil || ip.IsUnspecified() || ip.IsMulticast() {
		return nil, errors.New("cluster listener requires an explicit local IP and port")
	}
	data, err := os.ReadFile(os.Getenv("OPENVCP_CLUSTER_ENROLLMENT"))
	if err != nil {
		return nil, err
	}
	nodes, err := enrollment(data)
	if err != nil {
		return nil, err
	}
	planner, err := scheduler.New(nodes, heartbeat.Interval)
	if err != nil {
		return nil, err
	}
	planner.UseStore(reservationStore{store: store})
	startup, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if err := planner.Restore(startup); err != nil {
		return nil, err
	}
	cert, ca, err := heartbeat.LoadCredentials()
	if err != nil {
		return nil, err
	}
	srv, err := heartbeat.Server(cert, ca, planner)
	if err != nil {
		return nil, err
	}
	listener, err := net.Listen("tcp", address)
	if err != nil {
		return nil, err
	}
	return &clusterListener{planner, srv, listener}, nil
}
