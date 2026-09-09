// Package main implements the OpenVCP Observability API server.
// Replaces the Python observability server with a Go service that:
// - Proxies PromQL queries to VictoriaMetrics
// - Provides health/readiness endpoints
// - Enforces JWT authentication + RBAC
// - Exposes Prometheus metrics for self-monitoring
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/openvcp/observability-api/internal/config"
	"github.com/openvcp/observability-api/internal/handler"
	"github.com/openvcp/observability-api/internal/middleware"
)

func main() {
	cfg := config.Load()
	handler.InitClient(cfg)

	// Initialize Gin
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(middleware.Logger())
	r.Use(middleware.CORS())

	// Prometheus metrics endpoint
	r.GET("/metrics", gin.WrapH(promhttp.Handler()))

	// Health endpoints (no auth required)
	r.GET("/health/live", handler.Liveness)
	r.GET("/health/ready", handler.Readiness)
	r.GET("/health", handler.Health)

	// Health aliases under /api/v1 (reachable through the /observability nginx prefix)
	r.GET("/api/v1/health", handler.Health)
	r.GET("/api/v1/health/live", handler.Liveness)
	r.GET("/api/v1/health/ready", handler.Readiness)

	// Auth required endpoints (optional via config.auth.enabled)
	auth := r.Group("/api/v1")
	if cfg.Auth.Enabled {
		auth.Use(middleware.Auth(cfg.Auth.JWTSecret))
		auth.Use(middleware.RequirePermission("observability.view"))
	}

	metrics := auth.Group("/metrics")
	{
		metrics.GET("", handler.QueryMetrics)
		metrics.GET("/latest", handler.LatestMetrics)
		metrics.GET("/series", handler.Series)
		metrics.POST("/query", handler.QueryRange)
	}

	instances := auth.Group("/instances")
	{
		instances.GET("", handler.ListInstances)
		instances.GET("/:name/metrics", handler.InstanceMetrics)
	}

	repositories := auth.Group("/repositories")
	{
		repositories.GET("", handler.ListRepositories)
		repositories.GET("/:name/stats", handler.RepositoryStats)
	}

	alerts := auth.Group("/alerts")
	{
		alerts.GET("", handler.ListAlerts)
		alerts.POST("", handler.CreateAlert)
		alerts.PUT("/:id", handler.UpdateAlert)
		alerts.DELETE("/:id", handler.DeleteAlert)
	}

	// Start server
	srv := &http.Server{
		Addr:    cfg.Server.Address,
		Handler: r,
	}

	go func() {
		log.Printf("Observability API listening on %s", cfg.Server.Address)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server error: %v", err)
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down server...")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}
	log.Println("Server exited")
}