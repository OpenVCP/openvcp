package handler

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/openvcp/observability-api/internal/config"
	"github.com/openvcp/observability-api/internal/victoriametrics"
)

var vmClient *victoriametrics.Client
var cfg *config.Config

func InitClient(c *config.Config) {
	cfg = c
	vmClient = victoriametrics.New(c.VictoriaMetrics.URL, c.VictoriaMetrics.QueryTimeout)
}

// Health endpoints (no auth)
func Liveness(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "alive"})
}

func Readiness(c *gin.Context) {
	if vmClient == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "not ready", "reason": "vm client not initialized"})
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Try a simple query
	_, err := vmClient.Query(ctx, "up")
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "not ready", "reason": "victoriametrics unreachable"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "ready"})
}

func Health(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":    "ok",
		"service":   "observability-api",
		"version":   "1.0.0",
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	})
}

// Metrics endpoints
func QueryMetrics(c *gin.Context) {
	query := c.Query("query")
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query parameter required"})
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	resp, err := vmClient.Query(ctx, query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, resp)
}

func LatestMetrics(c *gin.Context) {
	// Get latest values for key metrics
	queries := map[string]string{
		"load":           "openvcp_host_load1",
		"memory_total":   "openvcp_host_memory_bytes",
		"memory_used":    "openvcp_host_memory_used_bytes",
		"disk_total":     "openvcp_disk_total_bytes",
		"disk_used":      "openvcp_disk_used_bytes",
		"instance_count": "count(openvcp_instance_info)",
	}

	results := make(map[string]interface{})
	for key, query := range queries {
		ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
		resp, err := vmClient.Query(ctx, query)
		cancel()
		if err != nil {
			results[key] = nil
			continue
		}
		if len(resp.Data.Result) > 0 {
			results[key] = resp.Data.Result[0].Value
		} else {
			results[key] = nil
		}
	}

	c.JSON(http.StatusOK, gin.H{"data": results})
}

func Series(c *gin.Context) {
	match := c.Query("match[]")
	if match == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "match[] parameter required"})
		return
	}

	start := time.Now().Add(-24 * time.Hour)
	end := time.Now()

	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	resp, err := vmClient.Series(ctx, []string{match}, start, end)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, resp)
}

func QueryRange(c *gin.Context) {
	var req struct {
		Query string `json:"query" binding:"required"`
		Start int64 `json:"start" binding:"required"`
		End   int64 `json:"end" binding:"required"`
		Step  string `json:"step" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	start := time.Unix(req.Start, 0)
	end := time.Unix(req.End, 0)
	step, err := time.ParseDuration(req.Step)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid step duration"})
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	resp, err := vmClient.QueryRange(ctx, req.Query, start, end, step)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, resp)
}

func ListInstances(c *gin.Context) {
	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	resp, err := vmClient.Series(ctx, []string{"openvcp_instance_info"}, time.Now().Add(-24*time.Hour), time.Now())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	type InstanceInfo struct {
		Name   string `json:"name"`
		Type   string `json:"type"`
		Status string `json:"status"`
	}

	instances := make([]InstanceInfo, 0)
	for _, labels := range resp.Data {
		instances = append(instances, InstanceInfo{
			Name:   labels["instance"],
			Type:   labels["type"],
			Status: labels["status"],
		})
	}

	c.JSON(http.StatusOK, gin.H{"data": instances})
}

func InstanceMetrics(c *gin.Context) {
	name := c.Param("name")
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "instance name required"})
		return
	}

	queries := map[string]string{
		"cpu_usage_ns":  "openvcp_instance_cpu_usage_nanoseconds{instance=\"" + name + "\"}",
		"memory_used":   "openvcp_instance_memory_usage_bytes{instance=\"" + name + "\"}",
		"memory_limit":  "openvcp_instance_memory_limit_bytes{instance=\"" + name + "\"}",
		"disk_usage":    "openvcp_instance_disk_usage_bytes{instance=\"" + name + "\"}",
		"disk_total":    "openvcp_instance_disk_total_bytes{instance=\"" + name + "\"}",
		"net_rx":        "openvcp_instance_network_rx_bytes{instance=\"" + name + "\"}",
		"net_tx":        "openvcp_instance_network_tx_bytes{instance=\"" + name + "\"}",
	}

	results := make(map[string]interface{})
	for key, query := range queries {
		ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
		resp, err := vmClient.Query(ctx, query)
		cancel()
		if err != nil {
			results[key] = nil
			continue
		}
		if len(resp.Data.Result) > 0 {
			results[key] = resp.Data.Result[0].Value
		}
	}

	c.JSON(http.StatusOK, gin.H{"instance": name, "data": results})
}

func ListRepositories(c *gin.Context) {
	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	resp, err := vmClient.Query(ctx, "openvcp_storage_pool_used_bytes")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	type Repo struct {
		Name   string  `json:"name"`
		Driver string  `json:"driver"`
		Used   float64 `json:"used_bytes"`
	}

	repos := make([]Repo, 0)
	for _, s := range resp.Data.Result {
		val := 0.0
		if len(s.Value) >= 2 {
			if v, ok := s.Value[1].(string); ok {
				if f, err := strconv.ParseFloat(v, 64); err == nil {
					val = f
				}
			}
		}
		repos = append(repos, Repo{
			Name:   s.Metric["pool"],
			Driver: s.Metric["driver"],
			Used:   val,
		})
	}

	c.JSON(http.StatusOK, gin.H{"data": repos})
}

func RepositoryStats(c *gin.Context) {
	name := c.Param("name")
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "repository name required"})
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), cfg.VictoriaMetrics.QueryTimeout)
	defer cancel()

	query := "openvcp_storage_pool_used_bytes{pool=\"" + name + "\"}"
	resp, err := vmClient.Query(ctx, query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, resp)
}

func ListAlerts(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
	defer cancel()

	alerts := []gin.H{}
	now := time.Now().UTC().Format(time.RFC3339)

	// Rule 1: instances that are not Running
	instQuery, err := vmClient.Query(ctx, "openvcp_instance_info")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	for _, s := range instQuery.Data.Result {
		name := s.Metric["instance"]
		if name == "" || s.Metric["job"] == "openvcp-agent" {
			continue
		}
		status := s.Metric["status"]
		if status != "" && status != "Running" {
			alerts = append(alerts, gin.H{
				"id":        "instance-" + name,
				"name":      "Instance not running",
				"severity":  "critical",
				"status":    "firing",
				"detail":    "Instance " + name + " is in state " + status,
				"target":    name,
				"startsAt":  now,
				"source":    "openvcp-observability",
				"current":   status,
				"threshold": "Running",
			})
		}
	}

	// Rule 2: high memory usage per instance (>85% of limit)
	memQuery, err := vmClient.Query(ctx, "openvcp_instance_memory_usage_bytes")
	if err == nil {
		limitQuery, err := vmClient.Query(ctx, "openvcp_instance_memory_limit_bytes")
		if err == nil {
			limits := map[string]float64{}
			for _, s := range limitQuery.Data.Result {
				if len(s.Value) >= 2 {
					limits[s.Metric["instance"]] = toFloat(s.Value[1])
				}
			}
			for _, s := range memQuery.Data.Result {
				name := s.Metric["instance"]
				if name == "" || s.Metric["job"] == "openvcp-agent" || len(s.Value) < 2 {
					continue
				}
				limit := limits[name]
				used := toFloat(s.Value[1])
				if limit > 0 && used/limit > 0.85 {
					alerts = append(alerts, gin.H{
						"id":        "memory-" + name,
						"name":      "High memory usage",
						"severity":  "warning",
						"status":    "firing",
						"detail":    "Instance " + name + " memory usage is " + fmtPercent(used/limit) + " (limit " + formatBytes(limit) + ")",
						"target":    name,
						"startsAt":  now,
						"source":    "openvcp-observability",
						"current":   fmtPercent(used/limit),
						"threshold": "85%",
					})
				}
			}
		}
	}

	// Rule 3: high CPU usage per instance (>85%)
	cpuQuery, err := vmClient.Query(ctx, "rate(openvcp_instance_cpu_usage_nanoseconds[5m])")
	if err == nil {
		cpuLimitQuery, err := vmClient.Query(ctx, "openvcp_instance_cpu_limit")
		if err == nil {
			cpuLimits := map[string]float64{}
			for _, s := range cpuLimitQuery.Data.Result {
				if len(s.Value) >= 2 {
					cpuLimits[s.Metric["instance"]] = toFloat(s.Value[1])
				}
			}
			for _, s := range cpuQuery.Data.Result {
				name := s.Metric["instance"]
				if name == "" || s.Metric["job"] == "openvcp-agent" || len(s.Value) < 2 {
					continue
				}
				limit := cpuLimits[name]
				usage := toFloat(s.Value[1])
				if limit > 0 && usage/limit > 0.85 {
					alerts = append(alerts, gin.H{
						"id":        "cpu-" + name,
						"name":      "High CPU usage",
						"severity":  "warning",
						"status":    "firing",
						"detail":    "Instance " + name + " CPU usage is " + fmtPercent(usage/limit),
						"target":    name,
						"startsAt":  now,
						"source":    "openvcp-observability",
						"current":   fmtPercent(usage/limit),
						"threshold": "85%",
					})
				}
			}
		}
	}

	// Rule 4: host load average high relative to CPU cores (>85%)
	loadQuery, err := vmClient.Query(ctx, "openvcp_host_load1")
	if err == nil {
		coresQuery, err := vmClient.Query(ctx, "openvcp_host_cpu_cores_total")
		if err == nil {
			cores := 1.0
			for _, s := range coresQuery.Data.Result {
				if len(s.Value) >= 2 {
					cores = toFloat(s.Value[1])
				}
			}
			for _, s := range loadQuery.Data.Result {
				if len(s.Value) < 2 {
					continue
				}
				load := toFloat(s.Value[1])
				if load > cores*0.85 {
					alerts = append(alerts, gin.H{
						"id":        "host-load",
						"name":      "Host load high",
						"severity":  "warning",
						"status":    "firing",
						"detail":    "Host load average (1min) is " + fmt.Sprintf("%.2f", load) + " on " + fmt.Sprintf("%.0f", cores) + " cores",
						"target":    "openvcp",
						"startsAt":  now,
						"source":    "openvcp-observability",
						"current":   fmt.Sprintf("%.2f", load),
						"threshold": fmt.Sprintf("%.0f cores", cores),
					})
				}
			}
		}
	}

	// Rule 5: storage pool usage high (>85% of total)
	poolUsedQuery, err := vmClient.Query(ctx, "openvcp_storage_pool_used_bytes")
	if err == nil {
		poolTotalQuery, err := vmClient.Query(ctx, "openvcp_storage_pool_total_bytes")
		if err == nil {
			totals := map[string]float64{}
			for _, s := range poolTotalQuery.Data.Result {
				if len(s.Value) >= 2 {
					totals[s.Metric["pool"]] = toFloat(s.Value[1])
				}
			}
			// Deduplicate by pool: take max used (scrape has real data, OTLP has 0)
			usedByPool := map[string]float64{}
			for _, s := range poolUsedQuery.Data.Result {
				name := s.Metric["pool"]
				if name == "" || len(s.Value) < 2 {
					continue
				}
				used := toFloat(s.Value[1])
				if used > usedByPool[name] {
					usedByPool[name] = used
				}
			}
			for name, used := range usedByPool {
				total := totals[name]
				if total > 0 && used/total > 0.85 {
					alerts = append(alerts, gin.H{
						"id":        "storage-" + name,
						"name":      "Storage pool critical",
						"severity":  "critical",
						"status":    "firing",
						"detail":    "Storage pool " + name + " usage is " + fmtPercent(used/total) + " (" + formatBytes(used) + " / " + formatBytes(total) + ")",
						"target":    name,
						"startsAt":  now,
						"source":    "openvcp-observability",
						"current":   fmtPercent(used/total),
						"threshold": "85%",
					})
				} else if used > 0 {
					// Info alert for pools with data
					alerts = append(alerts, gin.H{
						"id":        "storage-info-" + name,
						"name":      "Storage pool usage",
						"severity":  "info",
						"status":    "firing",
						"detail":    "Storage pool " + name + " using " + formatBytes(used) + (func() string { if total > 0 { return " / " + formatBytes(total) } else { return "" } })(),
						"target":    name,
						"startsAt":  now,
						"source":    "openvcp-observability",
						"current":   formatBytes(used),
						"threshold": "tracked",
					})
				}
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"data": alerts})
}

func CreateAlert(c *gin.Context) {
	c.JSON(http.StatusNotImplemented, gin.H{"error": "not implemented"})
}

func UpdateAlert(c *gin.Context) {
	c.JSON(http.StatusNotImplemented, gin.H{"error": "not implemented"})
}

func DeleteAlert(c *gin.Context) {
	c.JSON(http.StatusNotImplemented, gin.H{"error": "not implemented"})
}

func toFloat(v interface{}) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case json.Number:
		f, _ := x.Float64()
		return f
	case string:
		var f float64
		fmt.Sscanf(x, "%f", &f)
		return f
	}
	return 0
}

func fmtPercent(ratio float64) string {
	return fmt.Sprintf("%.1f%%", ratio*100)
}

func formatBytes(b float64) string {
	const unit = 1024.0
	if b < unit {
		return fmt.Sprintf("%.0f B", b)
	}
	div, exp := unit, 0
	for n := b / unit; n >= unit; n /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %ciB", b/div, "KMGTPE"[exp])
}