#!/usr/bin/env bash
# test.sh - Run all tests
# Usage: ./scripts/test.sh [component]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

COMPONENT="${1:-all}"

echo "🧪 Running OpenVCP tests..."

test_backend() {
    echo "Testing backend..."
    cd "$REPO_ROOT/backend/openvcp-manager"
    ./mvnw test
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

test_terraform() {
    echo "Testing Terraform provider..."
    cd "$REPO_ROOT/terraform/terraform-provider-openvcp"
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
    terraform)
        test_terraform
        ;;
    all)
        test_backend
        test_frontend
        test_agent
        test_cli
        test_terraform
        ;;
    *)
        echo "Usage: $0 [backend|frontend|agent|cli|terraform|all]"
        exit 1
        ;;
esac

echo "✅ Tests complete for: $COMPONENT"