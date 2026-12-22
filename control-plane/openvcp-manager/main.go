// Command openvcp-manager serves the staged v1 routes on loopback only.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/OpenVCP/openvcp/control-plane/internal/postgres"
	api "github.com/OpenVCP/openvcp/control-plane/openvcp-api"
	auth "github.com/OpenVCP/openvcp/control-plane/openvcp-auth"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if err := run(ctx); err != nil {
		slog.Error("manager failed", "reason", err)
		os.Exit(1)
	}
}

func nativeCORS(next http.Handler) http.Handler {
	allowed := map[string]bool{
		"https://10.105.0.205":  true,
		"https://10.124.0.14":   true,
		"https://10.124.0.1":    true,
		"https://10.124.10.50":  true,
		"https://openvcp.local": true,
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			base := origin
			if i := strings.LastIndex(base, ":"); i > strings.Index(base, "://")+2 {
				base = base[:i]
			}
			if allowed[origin] || allowed[base] {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Access-Control-Allow-Credentials", "true")
				w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Authorization,Content-Type,X-Request-ID")
				w.Header().Set("Access-Control-Max-Age", "3600")
				w.Header().Add("Vary", "Origin")
			}
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func run(ctx context.Context) error {
	key, err := os.ReadFile(os.Getenv("OPENVCP_JWT_SECRET_FILE"))
	if err != nil {
		return errors.New("cannot read OPENVCP_JWT_SECRET_FILE")
	}
	dsn := os.Getenv("OPENVCP_DATABASE_URL")
	if dsn == "" {
		return errors.New("missing OPENVCP_DATABASE_URL")
	}
	config, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return errors.New("invalid PostgreSQL configuration")
	}
	conn := config.ConnConfig
	if len(conn.Fallbacks) > 0 || (!strings.HasPrefix(conn.Host, "/") && (conn.TLSConfig == nil || conn.TLSConfig.InsecureSkipVerify)) {
		return errors.New("use a local PostgreSQL socket or a single TLS endpoint with sslmode=verify-full")
	}
	conn.ConnectTimeout = 5 * time.Second
	config.MaxConns = 8
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return errors.New("cannot initialize PostgreSQL pool")
	}
	defer pool.Close()
	store := postgres.Store{Pool: pool}
	service, err := auth.New(store, []byte(strings.TrimRight(string(key), "\r\n")))
	if err != nil {
		return err
	}
	startup, done := context.WithTimeout(ctx, 5*time.Second)
	defer done()
	if pool.Ping(startup) != nil {
		return errors.New("PostgreSQL unavailable")
	}
	internal, err := configureCluster(ctx, store)
	if err != nil {
		return err
	}
	var nodes api.Nodes
	stopped := make(chan error, 2)
	if internal != nil {
		nodes = internal.planner
		defer internal.server.Stop()
		defer internal.listener.Close()
		go func() { stopped <- internal.server.Serve(internal.listener) }()
	}
	handler := http.NewServeMux()
	handler.Handle("/api/v1/", api.WithFabric(service, store, nodes, localDisks, api.Fabric{Inventory: localInventory, Metrics: localMetrics, Resources: localPoolResources, StorageCapabilities: localStorageCapabilities, PoolUpdate: localPoolUpdate, PoolCreate: localPoolCreate, Volumes: localVolumes, Volume: localVolume, VolumeCreate: localVolumeCreate, VolumeDelete: localVolumeDelete, VolumeResize: localVolumeResize, Services: localServices, Service: localService, Packages: localPackages, Package: localPackage, PackageAction: localPackageAction, PackageUpdateAll: localPackageUpdateAll, System: localSystem, Processes: localProcesses, SysctlGet: localSysctlGet, SysctlSet: localSysctlSet, HostnameSet: localHostnameSet, TimezoneGet: localTimezoneGet, TimezoneSet: localTimezoneSet, ProcessSignal: localProcessSignal, Machines: localMachines, Machine: localMachine, MachineCreate: localMachineCreate, MachineAction: localMachineAction, MachineDelete: localMachineDelete, MachineRename: localMachineRename, MachineClone: localMachineClone, MachineSnapshots: localMachineSnapshots, MachineSnapshotCreate: localMachineSnapshotCreate, MachineSnapshotRestore: localMachineSnapshotRestore, MachineSnapshotDelete: localMachineSnapshotDelete, Containers: localContainers, Container: localContainer, ContainerCreate: localContainerCreate, ContainerAction: localContainerAction, ContainerExec: localContainerExec, Instances: localInstances, Instance: localInstance, InstanceCreate: localInstanceCreate, InstanceUpdate: localInstanceUpdate, Images: localImages, ImageDelete: localImageDelete, Templates: localTemplates, TemplateImport: localTemplateImport, TemplateDelete: localTemplateDelete, TemplateAlias: localTemplateAlias, TemplateArchive: localTemplateArchive, HostRuntime: localHostRuntime, HostAction: localHostAction, ConsoleDial: localConsoleDial, Firewall: localFirewall, FirewallNetwork: localFirewallNetwork, FirewallApply: localFirewallApply, FirewallDelete: localFirewallDelete, Mounts: localMounts, Routing: localRouting, RoutingApply: localRoutingApply, RoutingDelete: localRoutingDelete, Ceph: localCeph, Zfs: localZfs, Create: createLocal, Delete: deleteLocal, Update: updateLocal, Audit: store.DriverEvent}))
	handler.HandleFunc("GET /health/live", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("ok\n"))
	})
	handler.HandleFunc("GET /health/ready", func(w http.ResponseWriter, r *http.Request) {
		probe, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := store.Ready(probe); err != nil {
			slog.Warn("manager readiness probe failed", "error", err)
			http.Error(w, "not ready", http.StatusServiceUnavailable)
			return
		}
		_, _ = w.Write([]byte("ready\n"))
	})
	server := &http.Server{Addr: "127.0.0.1:8082", Handler: nativeCORS(http.TimeoutHandler(handler, 10*time.Second, "request timeout")), ReadHeaderTimeout: 3 * time.Second, ReadTimeout: 5 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32768}

	go func() { stopped <- server.ListenAndServe() }()
	select {
	case err := <-stopped:
		_ = server.Close()
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		return server.Shutdown(shutdown)
	}
}
