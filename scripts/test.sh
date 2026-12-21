#!/usr/bin/env bash
# test.sh - Run all tests
# Usage: ./scripts/test.sh [component]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

COMPONENT="${1:-all}"

echo "🧪 Running OpenVCP tests..."

test_backend() {
    echo "Testing Go control plane..."
    cd "$REPO_ROOT/control-plane"
    go test ./...
}

test_frontend() {
    echo "Testing frontend..."
    cd "$REPO_ROOT/frontend/openvcp-ui"
    pnpm test --run
}

test_agent() {
    echo "Testing agent..."
    cd "$REPO_ROOT/agent/openvcp-agent"
    go test -v -race ./...
}

test_cli() {
    echo "Testing CLI..."
    cd "$REPO_ROOT/cli/openvcp-cli"
    go test -v ./...
}


case $COMPONENT in
    backend)
        test_backend
        ;;
    frontend)
        test_frontend
        ;;
    agent)
        test_agent
        ;;
    cli)
        test_cli
        ;;
    all)
        test_backend
        test_frontend
        test_agent
        test_cli
        ;;
    *)
        echo "Usage: $0 [backend|frontend|agent|cli|all]"
        exit 1
        ;;
esac

echo "✅ Tests complete for: $COMPONENT"
