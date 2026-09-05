#!/usr/bin/env bash
# install.sh - Install OpenVCP on target system
# Usage: sudo ./scripts/install.sh [manager|agent|full]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

COMPONENT="${1:-full}"

if [[ $EUID -ne 0 ]]; then
    echo "This script must be run as root (use sudo)"
    exit 1
fi

echo "📦 Installing OpenVCP ($COMPONENT)..."

install_manager() {
    echo "Installing Manager..."
    
    # Create user
    id -u openvcp &>/dev/null || useradd -r -s /bin/false -d /opt/openvcp -m openvcp
    
    # Install Java if not present
    if ! command -v java &>/dev/null; then
        dnf install -y java-21-openjdk-headless
    fi
    
    # Install PostgreSQL & Redis
    dnf install -y postgresql-server redis
    postgresql-setup --initdb
    systemctl enable --now postgresql redis
    
    # Configure PostgreSQL
    sudo -u postgres psql -c "CREATE USER openvcp WITH PASSWORD 'changeme';" 2>/dev/null || true
    sudo -u postgres psql -c "CREATE DATABASE openvcp OWNER openvcp;" 2>/dev/null || true
    sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE openvcp TO openvcp;" 2>/dev/null || true
    
    # Copy Manager JAR
    mkdir -p /opt/openvcp/manager
    cp "$REPO_ROOT/backend/openvcp-manager/openvcp-api-gateway/target"/*.jar /opt/openvcp/manager/openvcp-manager.jar
    chown -R openvcp:openvcp /opt/openvcp
    
    # Install systemd unit
    cat > /etc/systemd/system/openvcp-manager.service <<'EOF'
[Unit]
Description=OpenVCP Manager
After=network.target postgresql.service redis.service
Requires=postgresql.service redis.service

[Service]
Type=notify
User=openvcp
Group=openvcp
EnvironmentFile=-/etc/openvcp/manager.env
ExecStart=/usr/bin/java -jar /opt/openvcp/manager/openvcp-manager.jar
Restart=on-failure
RestartSec=10
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF
    
    # Create config directory
    mkdir -p /etc/openvcp
    cat > /etc/openvcp/manager.env <<'EOF'
DB_HOST=localhost
DB_NAME=openvcp
DB_USER=openvcp
DB_PASSWORD=changeme
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
JWT_SECRET=changeme-in-production
GRPC_PORT=9090
GRPC_TLS_ENABLED=true
GRPC_CERT_PATH=/etc/openvcp/certs/manager.pem
GRPC_KEY_PATH=/etc/openvcp/certs/manager-key.pem
GRPC_CA_PATH=/etc/openvcp/certs/ca.pem
EOF
    chmod 600 /etc/openvcp/manager.env
    
    # Generate self-signed certs for development
    mkdir -p /etc/openvcp/certs
    if [[ ! -f /etc/openvcp/certs/ca.pem ]]; then
        openssl req -x509 -newkey rsa:4096 -keyout /etc/openvcp/certs/ca-key.pem -out /etc/openvcp/certs/ca.pem -days 365 -nodes -subj "/CN=OpenVCP CA"
        openssl req -newkey rsa:4096 -keyout /etc/openvcp/certs/manager-key.pem -out /etc/openvcp/certs/manager.csr -nodes -subj "/CN=openvcp-manager"
        openssl x509 -req -in /etc/openvcp/certs/manager.csr -CA /etc/openvcp/certs/ca.pem -CAkey /etc/openvcp/certs/ca-key.pem -CAcreateserial -out /etc/openvcp/certs/manager.pem -days 365 -sha256
    fi
    chmod 600 /etc/openvcp/certs/*-key.pem
    chmod 644 /etc/openvcp/certs/*.pem
    chown -R openvcp:openvcp /etc/openvcp
    
    systemctl daemon-reload
    systemctl enable --now openvcp-manager
    
    echo "Manager installed. Check status: systemctl status openvcp-manager"
}

install_agent() {
    echo "Installing Agent..."
    
    # Create user
    id -u openvcp-agent &>/dev/null || useradd -r -s /bin/false -d /var/lib/openvcp-agent -m openvcp-agent
    
    # Install Incus if not present
    if ! command -v incus &>/dev/null; then
        dnf install -y incus
    fi
    
    # Add agent user to incus-admin group
    usermod -a -G incus-admin openvcp-agent
    
    # Copy Agent binary
    mkdir -p /usr/local/bin
    cp "$REPO_ROOT/agent/openvcp-agent/bin/openvcp-agent-linux-amd64" /usr/local/bin/openvcp-agent
    chmod 755 /usr/local/bin/openvcp-agent
    
    # Install systemd unit
    cat > /etc/systemd/system/openvcp-agent.service <<'EOF'
[Unit]
Description=OpenVCP Agent
After=network.target incus.service
Requires=incus.service

[Service]
Type=notify
User=openvcp-agent
Group=openvcp-agent
EnvironmentFile=-/etc/openvcp/agent.env
ExecStart=/usr/local/bin/openvcp-agent
Restart=on-failure
RestartSec=5
LimitNOFILE=65536
AmbientCapabilities=CAP_DAC_OVERRIDE CAP_SYS_ADMIN

[Install]
WantedBy=multi-user.target
EOF
    
    # Create config directory
    mkdir -p /etc/openvcp
    cat > /etc/openvcp/agent.env <<'EOF'
MANAGER_ENDPOINT=manager.openvcp.internal:9090
MANAGER_CA_CERT=/etc/openvcp/certs/manager-ca.pem
MANAGER_CLIENT_CERT=/etc/openvcp/certs/agent-cert.pem
MANAGER_CLIENT_KEY=/etc/openvcp/certs/agent-key.pem
INCUS_SOCKET=/var/lib/incus/unix.socket
INCUS_PROJECT=openvcp
METRICS_LISTEN=:9100
METRICS_INTERVAL=30s
LOG_LEVEL=info
LOG_FORMAT=json
LOG_OUTPUT=journald
EOF
    chmod 600 /etc/openvcp/agent.env
    
    # Certificates will be provisioned by Manager on first registration
    mkdir -p /etc/openvcp/certs
    chown -R openvcp-agent:openvcp-agent /etc/openvcp
    
    systemctl daemon-reload
    systemctl enable --now openvcp-agent
    
    echo "Agent installed. Check status: systemctl status openvcp-agent"
}

case $COMPONENT in
    manager)
        install_manager
        ;;
    agent)
        install_agent
        ;;
    full)
        install_manager
        install_agent
        ;;
    *)
        echo "Usage: $0 [manager|agent|full]"
        exit 1
        ;;
esac

echo ""
echo "✅ Installation complete!"
echo ""
echo "Next steps:"
echo "  1. Configure /etc/openvcp/manager.env with production values"
echo "  2. Configure /etc/openvcp/agent.env with Manager endpoint"
echo "  3. Restart services: systemctl restart openvcp-manager openvcp-agent"
echo "  4. Access UI at https://<server-ip>"