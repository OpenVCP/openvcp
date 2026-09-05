#!/usr/bin/env bash
# build.sh - Build all OpenVCP components
# Usage: ./scripts/build.sh [component]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

COMPONENT="${1:-all}"

echo "🔨 Building OpenVCP components..."

build_backend() {
    echo "Building backend..."
    cd "$REPO_ROOT/backend/openvcp-manager"
    ./mvnw clean package -DskipTests
}

build_frontend() {
    echo "Building frontend..."
    cd "$REPO_ROOT/frontend/openvcp-ui"
    pnpm install --frozen-lockfile
    pnpm build
}

build_agent() {
    echo "Building agent..."
    cd "$REPO_ROOT/agent/openvcp-agent"
    make build-all
}

build_cli() {
    echo "Building CLI..."
    cd "$REPO_ROOT/cli/openvcp-cli"
    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o bin/openvcp-cli-linux-amd64 ./cmd/openvcp-cli
    CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o bin/openvcp-cli-linux-arm64 ./cmd/openvcp-cli
    CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w" -o bin/openvcp-cli-windows-amd64.exe ./cmd/openvcp-cli
    CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w" -o bin/openvcp-cli-darwin-amd64 ./cmd/openvcp-cli
    CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o bin/openvcp-cli-darwin-arm64 ./cmd/openvcp-cli
}

build_terraform() {
    echo "Building Terraform provider..."
    cd "$REPO_ROOT/terraform/terraform-provider-openvcp"
    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o terraform-provider-openvcp_linux_amd64 .
    CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w" -o terraform-provider-openvcp_darwin_amd64 .
    CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w" -o terraform-provider-openvcp_windows_amd64.exe .
}

build_appliance() {
    echo "Building appliance..."
    cd "$REPO_ROOT/appliance/installer"
    make iso
}

case $COMPONENT in
    backend)
        build_backend
        ;;
    frontend)
        build_frontend
        ;;
    agent)
        build_agent
        ;;
    cli)
        build_cli
        ;;
    terraform)
        build_terraform
        ;;
    appliance)
        build_appliance
        ;;
    all)
        build_backend
        build_frontend
        build_agent
        build_cli
        build_terraform
        build_appliance
        ;;
    *)
        echo "Usage: $0 [backend|frontend|agent|cli|terraform|appliance|all]"
        exit 1
        ;;
esac

echo "✅ Build complete for: $COMPONENT"