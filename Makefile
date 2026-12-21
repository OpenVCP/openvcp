# OpenVCP Makefile
# Standard commands for the native Go, Rust, Alpine and frontend stack.

VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
BUILD_TIME := $(shell date -u +%Y-%m-%dT%H:%M:%SZ)
GIT_COMMIT := $(shell git rev-parse --short HEAD 2>/dev/null || echo "unknown")

.PHONY: help build test lint security clean install dev bootstrap release package appliance

# Default target
help:
	@echo "OpenVCP - Open Virtual Compute Platform"
	@echo ""
	@echo "Usage: make <target>"
	@echo ""
	@echo "Targets:"
	@echo "  help        - Show this help"
	@echo "  bootstrap   - Bootstrap development environment (run once)"
	@echo "  dev         - Start development environment (all services)"
	@echo "  build       - Build all components"
	@echo "  test        - Run all tests"
	@echo "  lint        - Run linters on all code"
	@echo "  security    - Run security scans"
	@echo "  clean       - Clean build artifacts"
	@echo "  install     - Install binaries to system"
	@echo "  package     - Create distribution packages"
	@echo "  appliance   - Build appliance ISO"
	@echo "  release     - Create release (requires tag)"
	@echo ""
	@echo "Component-specific targets:"
	@echo "  build-backend      - Build native Go Manager and Rust Engine"
	@echo "  build-frontend     - Build React frontend"
	@echo "  build-agent        - Build Go agent"
	@echo "  build-cli          - Build internal appliance CLI"
	@echo ""
	@echo "  test-backend       - Test backend"
	@echo "  test-frontend      - Test frontend"
	@echo "  test-agent         - Test agent"
	@echo "  test-cli           - Test CLI"

# Bootstrap development environment
bootstrap:
	@./scripts/bootstrap.sh

# Start development environment
dev:
	@echo "1. Start PostgreSQL and export OPENVCP_DATABASE_URL and OPENVCP_JWT_SECRET_FILE"
	@echo "2. Start the native Manager with: cd control-plane && go run ./openvcp-manager"
	@echo "3. Start the native Engine through OpenRC on Alpine"
	@echo "4. Start the frontend"
	@cd frontend/openvcp-ui && pnpm dev &
	@echo ""
	@echo "Services starting... Access UI at http://localhost:3000"
	@echo "Manager API at https://localhost:8443"
	@echo "Agent gRPC at localhost:9091"

# Build all components
build: build-backend build-frontend build-agent build-cli

build-backend:
	@echo "Building native control plane and engine..."
	@mkdir -p dist
	@cd control-plane && go test ./...
	@go build -o dist/openvcp-manager ./control-plane/openvcp-manager
	@cargo build --release -p openvcp-engine

build-legacy-java:
	@cd backend/openvcp-manager && ./mvnw clean package -DskipTests

build-frontend:
	@echo "Building frontend..."
	@cd frontend/openvcp-ui && pnpm install --frozen-lockfile && pnpm build

build-agent:
	@echo "Building agent..."
	@cd agent/openvcp-agent && make build-all

build-cli:
	@echo "Building CLI..."
	@cd cli/openvcp-cli && \
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/ovc ./cmd/ovc

# Test all components
test: test-backend test-frontend test-agent test-cli

test-backend:
	@cd control-plane && go test ./...
	@cargo test -p openvcp-engine

test-legacy-java:
	@cd backend/openvcp-manager && ./mvnw test

test-frontend:
	@cd frontend/openvcp-ui && pnpm test --run

test-agent:
	@cd agent/openvcp-agent && go test -v -race ./...

test-cli:
	@cd cli/openvcp-cli && go test -v ./...

# Lint all code
lint:
	@echo "Running linters..."
	@find . -name "*.sh" -not -path "./.git/*" -not -path "./node_modules/*" -not -path "./target/*" -not -path "./build/*" -not -path "./dist/*" | xargs shellcheck || true
	@find . -name "*.yml" -o -name "*.yaml" | grep -v ".git" | grep -v "node_modules" | xargs yamllint || true
	@find . -name "*.md" -not -path "./.git/*" -not -path "./node_modules/*" | xargs markdownlint || true
	@find . -name "Dockerfile*" -o -name "Containerfile*" -o -name "docker-compose*.yml" | grep -v ".git" | xargs hadolint || true
	@find . -name "*.tf" -not -path "./.git/*" | xargs -I {} dirname {} | sort -u | xargs -I {} terraform fmt -check -diff {} || true
	@cd control-plane && go vet ./... || true
	@cargo fmt --all -- --check
	@cargo clippy --workspace --all-targets -- -D warnings || true
	@cd frontend/openvcp-ui && pnpm lint && pnpm typecheck || true
	@cd agent/openvcp-agent && go vet ./... && gofmt -l . | grep -q . && exit 1 || true
	@cd cli/openvcp-cli && go vet ./... && gofmt -l . | grep -q . && exit 1 || true

# Security scans
security:
	@echo "Running security scans..."
	@trivy fs --severity CRITICAL,HIGH --format sarif --output trivy-results.sarif . || true
	@gitleaks detect --source . --config .github/gitleaks.toml --verbose || true
	@cd control-plane && govulncheck ./... || true
	@cargo audit || true

# Clean build artifacts
clean:
	@echo "Cleaning build artifacts..."
	@rm -rf backend/openvcp-manager/**/target
	@rm -rf frontend/openvcp-ui/dist frontend/openvcp-ui/node_modules frontend/openvcp-ui/.vite
	@rm -rf agent/openvcp-agent/bin agent/openvcp-agent/coverage.out
	@rm -rf cli/openvcp-cli/bin
	@rm -rf appliance/installer/build
	@rm -f trivy-results.sarif dependency-check-report
	@docker system prune -f || true

# Install binaries to system
install:
	@echo "Installing binaries..."
	@sudo install -m 755 agent/openvcp-agent/bin/openvcp-agent-linux-amd64 /usr/local/bin/openvcp-agent
	@sudo install -m 644 agent/openvcp-agent/scripts/openvcp-agent.service /etc/systemd/system/
	@sudo install -m 644 agent/openvcp-agent/scripts/logrotate /etc/logrotate.d/openvcp-agent
	@sudo systemctl daemon-reload

# Create distribution packages
package: build
	@echo "Creating distribution packages..."
	@mkdir -p dist
	@tar -czf dist/openvcp-$(VERSION)-linux-amd64.tar.gz \
		dist/openvcp-manager \
		target/release/openvcp-engine \
		frontend/openvcp-ui/dist \
		agent/openvcp-agent/bin/openvcp-agent-linux-amd64 \
		scripts/ \
		README.md LICENSE
	@sha256sum dist/openvcp-$(VERSION)-linux-amd64.tar.gz > dist/openvcp-$(VERSION)-linux-amd64.tar.gz.sha256
	@echo "Package created: dist/openvcp-$(VERSION)-linux-amd64.tar.gz"

# Build appliance ISO
appliance:
	@cd appliance/installer && make iso

# Create release (requires git tag)
release:
	@if [ -z "$$(git tag -l v*)" ]; then \
		echo "No version tag found. Create a tag first: git tag v1.0.0 && git push origin v1.0.0"; \
		exit 1; \
	fi
	@./scripts/release.sh

# Verify git status
verify:
	@git status
	@git log --oneline --decorate --graph -20
	@git remote -v
