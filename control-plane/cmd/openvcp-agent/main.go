// Command openvcp-agent reports Linux inventory without Incus or host privileges.
package main

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	pb "github.com/OpenVCP/openvcp/control-plane/internal/clusterpb"
	"github.com/OpenVCP/openvcp/control-plane/internal/heartbeat"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials"
	"google.golang.org/grpc/status"
)

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if err := run(ctx); err != nil {
		slog.Error("agent failed", "reason", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	address := os.Getenv("OPENVCP_MANAGER_ADDRESS")
	host, port, err := net.SplitHostPort(address)
	if err != nil || host == "" || port == "" || strings.ContainsAny(host, "/\\") {
		return errors.New("manager address must be host:port")
	}
	cert, roots, err := heartbeat.LoadCredentials()
	if err != nil {
		return err
	}
	conn, err := grpc.NewClient("passthrough:///"+address, grpc.WithTransportCredentials(credentials.NewTLS(&tls.Config{
		MinVersion: tls.VersionTLS13, RootCAs: roots, Certificates: []tls.Certificate{cert}, ServerName: host,
	})))
	if err != nil {
		return err
	}
	defer conn.Close()
	client := pb.NewClusterClient(conn)
	dir := os.Getenv("OPENVCP_AGENT_STATE")
	if dir == "" {
		dir = "/var/lib/openvcp/agent"
	}
	volume := os.Getenv("OPENVCP_STORAGE_PATH")
	if volume == "" {
		volume = "/var/lib/openvcp"
	}
	lock, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer lock.Close()
	if err := syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		return fmt.Errorf("lock agent state: %w", err)
	}
	ticker := time.NewTicker(heartbeat.Interval)
	defer ticker.Stop()
	for {
		seq, err := next(dir)
		if err != nil {
			return err
		}
		report := sample(seq, "/proc/meminfo", volume)
		report.Kvm = report.Healthy && machineAccess()
		if !report.Healthy {
			slog.Warn("host measurements unavailable")
		}
		call, cancel := context.WithTimeout(ctx, 5*time.Second)
		ack, err := client.Heartbeat(call, report)
		cancel()
		if ctx.Err() != nil {
			return nil
		}
		if err != nil {
			slog.Warn("heartbeat failed", "code", status.Code(err))
		} else if ack.AcceptedSequence != seq {
			return errors.New("invalid heartbeat acknowledgement")
		}
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
	}
}

// Persist before sending. Gaps after a crash are safe, sequence reuse isn't.
func next(dir string) (uint64, error) {
	path := filepath.Join(dir, "sequence")
	var seq uint64
	raw, err := os.ReadFile(path)
	if err == nil {
		seq, err = strconv.ParseUint(strings.TrimSpace(string(raw)), 10, 64)
		if err != nil || seq == ^uint64(0) {
			return 0, errors.New("invalid sequence file")
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return 0, err
	}
	seq++
	f, err := os.CreateTemp(dir, ".sequence-")
	if err != nil {
		return 0, err
	}
	defer os.Remove(f.Name())
	_, err = fmt.Fprintln(f, seq)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err = errors.Join(err, closeErr); err != nil {
		return 0, err
	}
	if err = os.Rename(f.Name(), path); err != nil {
		return 0, err
	}
	parent, err := os.Open(dir)
	if err != nil {
		return 0, err
	}
	defer parent.Close()
	return seq, parent.Sync()
}

// Keep scheduling disabled until the runtime can account for allocations.
func sample(seq uint64, meminfo, volume string) *pb.HeartbeatRequest {
	req := &pb.HeartbeatRequest{Sequence: seq}
	data, err := os.ReadFile(meminfo)
	var fs syscall.Statfs_t
	if err != nil || syscall.Statfs(volume, &fs) != nil || fs.Bsize <= 0 || fs.Bavail > ^uint64(0)/uint64(fs.Bsize) {
		return req
	}
	for _, line := range strings.Split(string(data), "\n") {
		fields := strings.Fields(line)
		if len(fields) != 3 || fields[0] != "MemAvailable:" || fields[2] != "kB" {
			continue
		}
		kib, err := strconv.ParseUint(fields[1], 10, 54)
		if err != nil {
			return req
		}
		req.VisibleCpus = uint32(runtime.NumCPU())
		req.AvailableMemoryBytes = kib * 1024
		req.AvailableDiskBytes = fs.Bavail * uint64(fs.Bsize)
		req.Healthy = true
		return req
	}
	return req
}
