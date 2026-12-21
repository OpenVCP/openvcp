#!/usr/bin/env bash
# bootstrap.sh - Bootstrap OpenVCP development environment
# Usage: ./scripts/bootstrap.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

echo "🚀 Bootstrapping OpenVCP development environment..."

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() { echo -e "${BLUE}[INFO]${NC} $*"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# Check if running as root (not recommended for dev)
if [[ $EUID -eq 0 ]]; then
    log_warn "Running as root. Consider using a non-root user for development."
fi

# Detect OS
if [[ -f /etc/os-release ]]; then
    . /etc/os-release
    OS=$ID
    VERSION=$VERSION_ID
else
    log_error "Cannot detect OS"
    exit 1
fi

log_info "Detected OS: $OS $VERSION"

# Install dependencies based on OS
case $OS in
    rocky|rhel|centos|fedora)
        log_info "Installing dependencies via dnf..."
        sudo dnf install -y \
            git \
            nodejs-22 \
            golang \
            make \
            gcc \
            postgresql-server \
            redis \
            docker \
            podman \
            shellcheck \
            yamllint \
            markdownlint-cli \
            hadolint \
            pnpm
        ;;
    ubuntu|debian)
        log_info "Installing dependencies via apt..."
        sudo apt-get update
        sudo apt-get install -y \
            git \
            nodejs \
            golang \
            make \
            gcc \
            postgresql \
            redis-server \
            docker.io \
            podman \
            shellcheck \
            yamllint \
            node-markdownlint-cli \
            hadolint \
            pnpm
        ;;
    *)
        log_warn "Unsupported OS: $OS. Please install dependencies manually."
        ;;
esac

# Enable and start services
log_info "Starting services..."
sudo systemctl enable --now postgresql 2>/dev/null || true
sudo systemctl enable --now redis 2>/dev/null || true
sudo systemctl enable --now docker 2>/dev/null || true

# Configure PostgreSQL
log_info "Configuring PostgreSQL..."
sudo -u postgres psql -c "CREATE USER openvcp WITH PASSWORD 'openvcp';" 2>/dev/null || true
sudo -u postgres psql -c "CREATE DATABASE openvcp OWNER openvcp;" 2>/dev/null || true
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE openvcp TO openvcp;" 2>/dev/null || true

# Install frontend dependencies
log_info "Installing frontend dependencies..."
cd "$REPO_ROOT/frontend/openvcp-ui"
if [[ -f package.json ]]; then
    pnpm install
fi

# Build native control plane
log_info "Building native control plane..."
cd "$REPO_ROOT/control-plane"
go test ./...
go build ./openvcp-manager

# Build agent
log_info "Building agent..."
cd "$REPO_ROOT/agent/openvcp-agent"
if [[ -f go.mod ]]; then
    make build
fi

# Build CLI
log_info "Building CLI..."
cd "$REPO_ROOT/cli/openvcp-cli"
if [[ -f go.mod ]]; then
    go build -o bin/ovc ./cmd/ovc
fi

# Setup git hooks
log_info "Setting up git hooks..."
cd "$REPO_ROOT"
cat > .git/hooks/pre-commit <<'EOF'
#!/usr/bin/env bash
# Pre-commit hook

# Check for secrets
if git diff --cached --name-only | xargs grep -l "github_pat_\|ghp_\|gho_\|ghu_\|ghs_\|ghr_" 2>/dev/null; then
    echo "ERROR: Potential GitHub token found in staged files!"
    exit 1
fi

# Run shellcheck on staged shell scripts
git diff --cached --name-only -- "*.sh" | xargs shellcheck 2>/dev/null || true

# Run gofmt on staged Go files
git diff --cached --name-only -- "*.go" | xargs gofmt -l 2>/dev/null | grep -q . && {
    echo "ERROR: Go files not formatted. Run 'gofmt -w .'"
    exit 1
}

exit 0
EOF
chmod +x .git/hooks/pre-commit

log_success "Bootstrap complete!"
echo ""
echo "Next steps:"
echo "  1. Configure your environment variables (copy .env.example to .env)"
echo "  2. Start the Manager: ./control-plane/openvcp-manager"
echo "  3. Start the Agent: sudo ./agent/openvcp-agent/bin/openvcp-agent-linux-amd64"
echo "  4. Start the Frontend: cd frontend/openvcp-ui && pnpm dev"
echo "  5. Access UI at http://localhost:3000"
