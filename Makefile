# OpenVCP Makefile
# Provides standardized commands for development, testing, building, and releasing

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
	@echo "  build-backend      - Build Spring Boot backend"
	@echo "  build-frontend     - Build React frontend"
	@echo "  build-agent        - Build Go agent"
	@echo "  build-cli          - Build Go CLI"
	@echo "  build-terraform    - Build Terraform provider"
	@echo ""
	@echo "  test-backend       - Test backend"
	@echo "  test-frontend      - Test frontend"
	@echo "  test-agent         - Test agent"
	@echo "  test-cli           - Test CLI"
	@echo "  test-terraform     - Test Terraform provider"

# Bootstrap development environment
bootstrap:
	@./scripts/bootstrap.sh

# Start development environment
dev:
	@echo "Starting development environment..."
	@echo "1. Starting PostgreSQL & Redis..."
	@sudo systemctl start postgresql redis 2>/dev/null || true
	@echo "2. Starting Incus..."
	@sudo systemctl start incus 2>/dev/null || true
	@echo "3. Starting Manager (background)..."
	@cd backend/openvcp-manager && ./mvnw spring-boot:run &
	@echo "4. Starting Agent (background)..."
	@sudo ./agent/openvcp-agent/bin/openvcp-agent-linux-amd64 &
	@echo "5. Starting Frontend (background)..."
	@cd frontend/openvcp-ui && pnpm dev &
	@echo ""
	@echo "Services starting... Access UI at http://localhost:3000"
	@echo "Manager API at https://localhost:8443"
	@echo "Agent gRPC at localhost:9091"

# Build all components
build: build-backend build-frontend build-agent build-cli build-terraform

build-backend:
	@echo "Building backend..."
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
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/openvcp-cli-linux-amd64 ./cmd/openvcp-cli && \
	CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/openvcp-cli-linux-arm64 ./cmd/openvcp-cli && \
	CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/openvcp-cli-windows-amd64.exe ./cmd/openvcp-cli && \
	CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/openvcp-cli-darwin-amd64 ./cmd/openvcp-cli && \
	CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o bin/openvcp-cli-darwin-arm64 ./cmd/openvcp-cli

build-terraform:
	@echo "Building Terraform provider..."
	@cd terraform/terraform-provider-openvcp && \
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o terraform-provider-openvcp_linux_amd64 . && \
	CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o terraform-provider-openvcp_darwin_amd64 . && \
	CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w -X main.version=$(VERSION)" -o terraform-provider-openvcp_windows_amd64.exe .

# Test all components
test: test-backend test-frontend test-agent test-cli test-terraform

test-backend:
	@cd backend/openvcp-manager && ./mvnw test

test-frontend:
	@cd frontend/openvcp-ui && pnpm test --run

test-agent:
	@cd agent/openvcp-agent && go test -v -race ./...

test-cli:
	@cd cli/openvcp-cli && go test -v ./...

test-terraform:
	@cd terraform/terraform-provider-openvcp && go test -v ./...

# Lint all code
lint:
	@echo "Running linters..."
	@find . -name "*.sh" -not -path "./.git/*" -not -path "./node_modules/*" -not -path "./target/*" -not -path "./build/*" -not -path "./dist/*" | xargs shellcheck || true
	@find . -name "*.yml" -o -name "*.yaml" | grep -v ".git" | grep -v "node_modules" | xargs yamllint || true
	@find . -name "*.md" -not -path "./.git/*" -not -path "./node_modules/*" | xargs markdownlint || true
	@find . -name "Dockerfile*" -o -name "Containerfile*" -o -name "docker-compose*.yml" | grep -v ".git" | xargs hadolint || true
	@find . -name "*.tf" -not -path "./.git/*" | xargs -I {} dirname {} | sort -u | xargs -I {} terraform fmt -check -diff {} || true
	@cd backend/openvcp-manager && ./mvnw checkstyle:check pmd:check spotbugs:check || true
	@cd frontend/openvcp-ui && pnpm lint && pnpm typecheck || true
	@cd agent/openvcp-agent && go vet ./... && gofmt -l . | grep -q . && exit 1 || true
	@cd cli/openvcp-cli && go vet ./... && gofmt -l . | grep -q . && exit 1 || true
	@cd terraform/terraform-provider-openvcp && go vet ./... && gofmt -l . | grep -q . && exit 1 || true

# Security scans
security:
	@echo "Running security scans..."
	@trivy fs --severity CRITICAL,HIGH --format sarif --output trivy-results.sarif . || true
	@gitleaks detect --source . --config .github/gitleaks.toml --verbose || true
	@cd backend/openvcp-manager && ./mvnw org.owasp:dependency-check-maven:check || true

# Clean build artifacts
clean:
	@echo "Cleaning build artifacts..."
	@rm -rf backend/openvcp-manager/**/target
	@rm -rf frontend/openvcp-ui/dist frontend/openvcp-ui/node_modules frontend/openvcp-ui/.vite
	@rm -rf agent/openvcp-agent/bin agent/openvcp-agent/coverage.out
	@rm -rf cli/openvcp-cli/bin
	@rm -f terraform/terraform-provider-openvcp/terraform-provider-openvcp_*
	@rm -rf appliance/installer/build
	@rm -f trivy-results.sarif dependency-check-report
	@docker system prune -f || true

# Install binaries to system
install:
	@echo "Installing binaries..."
	@sudo install -m 755 agent/openvcp-agent/bin/openvcp-agent-linux-amd64 /usr/local/bin/openvcp-agent
	@sudo install -m 755 cli/openvcp-cli/bin/openvcp-cli-linux-amd64 /usr/local/bin/openvcp-cli
	@sudo install -m 644 agent/openvcp-agent/scripts/openvcp-agent.service /etc/systemd/system/
	@sudo install -m 644 agent/openvcp-agent/scripts/logrotate /etc/logrotate.d/openvcp-agent
	@sudo systemctl daemon-reload

# Create distribution packages
package: build
	@echo "Creating distribution packages..."
	@mkdir -p dist
	@tar -czf dist/openvcp-$(VERSION)-linux-amd64.tar.gz \
		backend/openvcp-manager/openvcp-api-gateway/target/*.jar \
		frontend/openvcp-ui/dist \
		agent/openvcp-agent/bin/openvcp-agent-linux-amd64 \
		cli/openvcp-cli/bin/openvcp-cli-linux-amd64 \
		terraform/terraform-provider-openvcp/terraform-provider-openvcp_linux_amd64 \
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