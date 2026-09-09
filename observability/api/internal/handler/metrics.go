package handler

import (
	"context"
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
	// Placeholder - alerts would come from a separate alerting system
	c.JSON(http.StatusOK, gin.H{"data": []interface{}{}})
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