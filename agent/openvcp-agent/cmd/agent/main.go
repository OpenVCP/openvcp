// Command openvcp-agent is the host component of the OpenVCP observability
// stack. It scrapes every Incus resource (host, workloads, storage pools,
// volumes, networks, images) and exposes them on a Prometheus endpoint and
// through OpenTelemetry OTLP to the observability collector.
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/prometheus/client_golang/prometheus/promhttp"
	"github.com/spf13/cobra"

	"github.com/rsdenck/openvcp/agent/openvcp-agent/pkg/collector"
	"github.com/rsdenck/openvcp/agent/openvcp-agent/pkg/otel"
)

var (
	version   = "dev"
	buildTime = ""
	gitCommit = ""

	collectionInterval time.Duration
	metricsAddr        string
	incusSocket        string
	otlpEndpoint       string
)

func main() {
	root := &cobra.Command{
		Use:     "openvcp-agent",
		Short:   "OpenVCP resource metrics agent",
		Version: version,
		RunE:    run,
	}

	flags := root.PersistentFlags()
	flags.DurationVarP(&collectionInterval, "interval", "i", 15*time.Second, "resource collection interval")
	flags.StringVarP(&metricsAddr, "metrics-addr", "m", ":9100", "address to serve Prometheus /metrics on")
	flags.StringVarP(&incusSocket, "socket", "s", "/var/lib/incus/unix.socket", "Incus unix socket path")
	flags.StringVar(&otlpEndpoint, "otlp-endpoint", "", "OpenTelemetry OTLP/HTTP endpoint (e.g. 10.124.0.19:4318), empty disables OTLP")

	if err := root.Execute(); err != nil {
		log.Fatal(err)
	}
}

func run(cmd *cobra.Command, args []string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	col, err := collector.New(incusSocket)
	if err != nil {
		return err
	}

	exp, err := otel.New("openvcp-agent", otlpEndpoint)
	if err != nil {
		return err
	}
	defer exp.Shutdown(ctx)
	exp.RegisterBridges(col)
	exp.RegisterBridges(col)

	// Collect immediately, then on interval.
	if err := col.Collect(); err != nil {
		log.Printf("initial collection failed: %v", err)
	}
	go func() {
		ticker := time.NewTicker(collectionInterval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if err := col.Collect(); err != nil {
					log.Printf("collection failed: %v", err)
				}
			}
		}
	}()

	mux := http.NewServeMux()
	mux.Handle("/metrics", promhttp.HandlerFor(col.Registry(), promhttp.HandlerOpts{}))
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	log.Printf("openvcp-agent %s serving /metrics on %s (interval=%s)",
		version, metricsAddr, collectionInterval)
	srv := &http.Server{Addr: metricsAddr, Handler: mux}
	errCh := make(chan error, 1)
	go func() { errCh <- srv.ListenAndServe() }()

	select {
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	case err := <-errCh:
		return err
	}
}
