#!/usr/bin/env bash
# build.sh - Build all OpenVCP components
# Usage: ./scripts/build.sh [component]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

COMPONENT="${1:-all}"

echo "🔨 Building OpenVCP components..."

build_backend() {
    echo "Building Go control plane..."
    cd "$REPO_ROOT/control-plane"
    go build -o "$REPO_ROOT/dist/openvcp-manager" ./openvcp-manager
    CGO_ENABLED=0 go build -o "$REPO_ROOT/dist/openvcp-agent" ./cmd/openvcp-agent
}

build_frontend() {
    echo "Building frontend..."
    cd "$REPO_ROOT/frontend/openvcp-ui"
    pnpm install --frozen-lockfile
    pnpm build
}

build_agent() {
    echo "Building native agent..."
    cd "$REPO_ROOT/agent/openvcp-agent"
    go build -o "$REPO_ROOT/dist/openvcp-agent" ./cmd/agent
}

build_cli() {
    echo "Building CLI..."
    cd "$REPO_ROOT/cli/openvcp-cli"
    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o bin/ovc ./cmd/ovc
}


build_appliance() {
    echo "Building Alpine appliance through the native workflow..."
    test -x "$REPO_ROOT/os/iso/build.sh"
    echo "Build the staged kernel and initramfs before invoking os/iso/build.sh."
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
    appliance)
        build_appliance
        ;;
    all)
        build_backend
        build_frontend
        build_agent
        build_cli
        build_appliance
        ;;
    *)
        echo "Usage: $0 [backend|frontend|agent|cli|appliance|all]"
        exit 1
        ;;
esac

echo "✅ Build complete for: $COMPONENT"
