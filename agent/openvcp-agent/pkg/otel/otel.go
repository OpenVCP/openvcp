// Package otel wires OpenTelemetry metric export for the OpenVCP agent.
// The agent reports host and native Engine resource gauge data via OTLP/HTTP so that
// the OpenTelemetry Collector (and Prometheus behind it) can ingest it.
package otel

import (
	"context"
	"time"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/exporters/otlp/otlpmetric/otlpmetrichttp"
	"go.opentelemetry.io/otel/metric"
	sdkmetric "go.opentelemetry.io/otel/sdk/metric"
	"go.opentelemetry.io/otel/sdk/resource"
	semconv "go.opentelemetry.io/otel/semconv/v1.43.0"

	"github.com/OpenVCP/openvcp/agent/openvcp-agent/pkg/collector"
)

// Exporter owns the OTLP metric pipeline.
type Exporter struct {
	provider *sdkmetric.MeterProvider
}

// New creates the OTLP metric pipeline. When otlpEndpoint is empty the OTLP
// exporter is skipped and no metrics are exported.
func New(serviceName, otlpEndpoint string) (*Exporter, error) {
	host, _ := hostname()

	res := resource.NewWithAttributes(
		semconv.SchemaURL,
		semconv.ServiceName(serviceName),
		semconv.ServiceVersion("1.0.0"),
		semconv.HostName(host),
	)

	opts := []sdkmetric.Option{sdkmetric.WithResource(res)}

	if otlpEndpoint != "" {
		exp, err := otlpmetrichttp.New(context.Background(),
			otlpmetrichttp.WithEndpoint(otlpEndpoint),
			otlpmetrichttp.WithInsecure(),
			otlpmetrichttp.WithTimeout(5*time.Second),
		)
		if err != nil {
			return nil, err
		}
		opts = append(opts, sdkmetric.WithReader(
			sdkmetric.NewPeriodicReader(exp, sdkmetric.WithInterval(15*time.Second)),
		))
	}

	provider := sdkmetric.NewMeterProvider(opts...)
	otel.SetMeterProvider(provider)

	return &Exporter{provider: provider}, nil
}

// RegisterBridges observes every resource metric from the collector snapshot
// and forwards it through the OTLP pipeline.
func (e *Exporter) RegisterBridges(c *collector.Collector) {
	meter := e.provider.Meter("openvcp.agent")

	must := func(inst metric.Float64ObservableGauge, err error) metric.Float64ObservableGauge {
		if err != nil {
			panic(err)
		}
		return inst
	}

	host, _ := hostname()
	base := []attribute.KeyValue{
		attribute.String("host", host),
		attribute.String("node", host),
	}

	hostCores, _ := meter.Float64ObservableGauge(
		"openvcp_host_cpu_cores_total",
		metric.WithDescription("Total CPU cores on the host."),
		metric.WithFloat64Callback(func(ctx context.Context, o metric.Float64Observer) error {
			if r := c.SnapshotResources(); r != nil {
				o.Observe(float64(r.CPU.Total), metric.WithAttributes(base...))
			}
			return nil
		}),
	)
	_ = hostCores

	// Instances: one observable gauge metrics describing CPU+mem gauges.
	must(meter.Float64ObservableGauge(
		"openvcp_instance_info",
		metric.WithDescription("Instance metadata (status and type)."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for _, inst := range c.SnapshotInstances() {
				o.Observe(1, metric.WithAttributes(
					attribute.String("host", host),
					attribute.String("node", host),
					attribute.String("instance", inst.Name),
					attribute.String("type", string(inst.Type)),
					attribute.String("status", inst.Status),
				))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_instance_cpu_usage_nanoseconds",
		metric.WithDescription("CPU usage in nanoseconds."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for name, st := range c.SnapshotStates() {
				o.Observe(float64(st.CPU.Usage), metric.WithAttributes(
					attribute.String("host", host), attribute.String("instance", name)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_instance_memory_usage_bytes",
		metric.WithDescription("Memory usage in bytes."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for name, st := range c.SnapshotStates() {
				o.Observe(float64(st.Memory.Usage), metric.WithAttributes(
					attribute.String("host", host), attribute.String("instance", name)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_storage_pool_used_bytes",
		metric.WithDescription("Used storage pool bytes."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			usage := c.SnapshotPoolUsage()
			for _, p := range c.SnapshotPools() {
				used := int64(0)
				if usage != nil {
					used = usage[p.Name]
				}
				o.Observe(float64(used), metric.WithAttributes(
					attribute.String("host", host), attribute.String("pool", p.Name),
					attribute.String("driver", p.Driver)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_storage_pool_total_bytes",
		metric.WithDescription("Total storage pool capacity in bytes."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			total := c.SnapshotPoolTotal()
			for _, p := range c.SnapshotPools() {
				t := int64(0)
				if total != nil {
					t = total[p.Name]
				}
				o.Observe(float64(t), metric.WithAttributes(
					attribute.String("host", host), attribute.String("pool", p.Name),
					attribute.String("driver", p.Driver)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_volume_size_bytes",
		metric.WithDescription("Volume size in bytes."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for _, v := range c.SnapshotVolumes() {
				o.Observe(float64(v.SizeBytes), metric.WithAttributes(
					attribute.String("host", host), attribute.String("pool", v.Pool),
					attribute.String("volume", v.Name)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_network_state_up",
		metric.WithDescription("1 if the network is up."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for _, n := range c.SnapshotNetworks() {
				v := 0.0
				if n.Status == "Created" {
					v = 1
				}
				o.Observe(v, metric.WithAttributes(
					attribute.String("host", host), attribute.String("network", n.Name),
					attribute.String("type", n.Type)))
			}
			return nil
		}),
	))

	must(meter.Float64ObservableGauge(
		"openvcp_image_size_bytes",
		metric.WithDescription("Image size in bytes."),
		metric.WithFloat64Callback(func(_ context.Context, o metric.Float64Observer) error {
			for _, img := range c.SnapshotImages() {
				o.Observe(float64(img.Size), metric.WithAttributes(
					attribute.String("host", host), attribute.String("image", img.Fingerprint[:12])))
			}
			return nil
		}),
	))
}

// Shutdown flushes and closes the provider.
func (e *Exporter) Shutdown(ctx context.Context) error {
	return e.provider.Shutdown(ctx)
}

func hostname() (string, error) { return "openvcp", nil }
