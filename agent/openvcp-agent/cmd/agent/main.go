// Command openvcp-agent is the host component of the OpenVCP observability
// stack. It scrapes native Engine resources (host, workloads, storage pools,
// volumes, networks, images) and exposes them on a Prometheus endpoint and
// through OpenTelemetry OTLP to the observability collector.
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/prometheus/client_golang/prometheus/promhttp"
	"github.com/spf13/cobra"

	"github.com/OpenVCP/openvcp/agent/openvcp-agent/pkg/collector"
	"github.com/OpenVCP/openvcp/agent/openvcp-agent/pkg/otel"
)

var (
	version   = "dev"
	buildTime = ""
	gitCommit = ""

	collectionInterval time.Duration
	metricsAddr        string
	enginePath         string
	otlpEndpoint       string
)

func main() {
	collectionInterval = envDuration("OPENVCP_AGENT_INTERVAL", 15*time.Second)
	metricsAddr = envOrDefault("OPENVCP_AGENT_METRICS_ADDR", ":9100")
	enginePath = envOrDefault("OPENVCP_AGENT_ENGINE", "/usr/libexec/openvcp/openvcp-engine")
	otlpEndpoint = os.Getenv("OPENVCP_AGENT_OTLP_ENDPOINT")
	root := &cobra.Command{
		Use:     "openvcp-agent",
		Short:   "OpenVCP resource metrics agent",
		Version: version,
		RunE:    run,
	}

	flags := root.PersistentFlags()
	flags.DurationVarP(&collectionInterval, "interval", "i", collectionInterval, "resource collection interval")
	flags.StringVarP(&metricsAddr, "metrics-addr", "m", metricsAddr, "address to serve Prometheus /metrics on")
	flags.StringVarP(&enginePath, "engine", "e", enginePath, "OpenVCP native Engine path")
	flags.StringVar(&otlpEndpoint, "otlp-endpoint", otlpEndpoint, "OpenTelemetry OTLP/HTTP endpoint (e.g. 10.124.0.19:4318), empty disables OTLP")

	if err := root.Execute(); err != nil {
		log.Fatal(err)
	}
}

func envOrDefault(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func envDuration(name string, fallback time.Duration) time.Duration {
	value := os.Getenv(name)
	if value == "" {
		return fallback
	}
	duration, err := time.ParseDuration(value)
	if err != nil || duration <= 0 {
		if seconds, parseErr := strconv.Atoi(value); parseErr == nil && seconds > 0 {
			return time.Duration(seconds) * time.Second
		}
		return fallback
	}
	return duration
}

func run(cmd *cobra.Command, args []string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	col, err := collector.New(enginePath)
	if err != nil {
		return err
	}

	exp, err := otel.New("openvcp-agent", otlpEndpoint)
	if err != nil {
		return err
	}
	defer exp.Shutdown(ctx)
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
