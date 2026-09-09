package config

import (
	"os"
	"time"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Server         ServerConfig         `yaml:"server"`
	VictoriaMetrics VictoriaMetricsConfig `yaml:"victoriametrics"`
	Auth           AuthConfig           `yaml:"auth"`
	Health         HealthConfig         `yaml:"health"`
	Logging        LoggingConfig        `yaml:"logging"`
}

type ServerConfig struct {
	Address      string        `yaml:"address"`
	ReadTimeout  time.Duration `yaml:"read_timeout"`
	WriteTimeout time.Duration `yaml:"write_timeout"`
}

type VictoriaMetricsConfig struct {
	URL          string        `yaml:"url"`
	QueryTimeout time.Duration `yaml:"query_timeout"`
}

type AuthConfig struct {
	Enabled   bool   `yaml:"enabled"`
	JWTSecret string `yaml:"jwt_secret"`
	JWTIssuer string `yaml:"jwt_issuer"`
	JWKSURL   string `yaml:"jwks_url"`
}

type HealthConfig struct {
	CheckInterval time.Duration `yaml:"check_interval"`
	VMTimeout     time.Duration `yaml:"vm_timeout"`
}

type LoggingConfig struct {
	Level  string `yaml:"level"`
	Format string `yaml:"format"`
}

var cfg *Config

func Load() *Config {
	if cfg != nil {
		return cfg
	}

	// Default config
	cfg = &Config{
		Server: ServerConfig{
			Address:      "0.0.0.0:8081",
			ReadTimeout:  10 * time.Second,
			WriteTimeout: 10 * time.Second,
		},
		VictoriaMetrics: VictoriaMetricsConfig{
			URL:          "http://localhost:8428",
			QueryTimeout: 30 * time.Second,
		},
		Auth: AuthConfig{
			Enabled:   true,
			JWTSecret: "change-me-in-production",
			JWTIssuer: "openvcp",
		},
		Health: HealthConfig{
			CheckInterval: 30 * time.Second,
			VMTimeout:     5 * time.Second,
		},
		Logging: LoggingConfig{
			Level:  "info",
			Format: "json",
		},
	}

	// Load from file if exists
	configPath := os.Getenv("OBSERVABILITY_CONFIG")
	if configPath == "" {
		configPath = "config.yaml"
	}
	if data, err := os.ReadFile(configPath); err == nil {
		if err := yaml.Unmarshal(data, cfg); err != nil {
			panic(err)
		}
	}

	// Override from env
	if addr := os.Getenv("OBSERVABILITY_ADDR"); addr != "" {
		cfg.Server.Address = addr
	}
	if vmURL := os.Getenv("VICTORIAMETRICS_URL"); vmURL != "" {
		cfg.VictoriaMetrics.URL = vmURL
	}
	if jwtSecret := os.Getenv("JWT_SECRET"); jwtSecret != "" {
		cfg.Auth.JWTSecret = jwtSecret
	}

	return cfg
}