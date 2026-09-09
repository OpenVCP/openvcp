#!/bin/bash
set -euo pipefail

VM_VERSION="1.93.16"
VM_ARCH="linux-amd64"
VM_URL="https://github.com/VictoriaMetrics/VictoriaMetrics/releases/download/v${VM_VERSION}/victoria-metrics-${VM_VERSION}-${VM_ARCH}.tar.gz"
INSTALL_DIR="/usr/local/bin"
DATA_DIR="/var/lib/victoriametrics"
LOG_DIR="/var/log/victoriametrics"
SERVICE_FILE="/opt/openvcp/observability/victoriametrics/victoriametrics.service"
USER="victoriametrics"

echo "=== Installing VictoriaMetrics v${VM_VERSION} ==="

# Create user
if ! id "$USER" &>/dev/null; then
    useradd --system --no-create-home --shell /usr/sbin/nologin "$USER"
    echo "Created user: $USER"
fi

# Create directories
mkdir -p "$DATA_DIR" "$LOG_DIR"
chown -R "$USER:$USER" "$DATA_DIR" "$LOG_DIR"

# Download and install
cd /tmp
echo "Downloading VictoriaMetrics..."
wget -q "$VM_URL" -O victoria-metrics.tar.gz
tar -xzf victoria-metrics.tar.gz
cp victoria-metrics-prod "$INSTALL_DIR/"
chmod +x "$INSTALL_DIR/victoria-metrics-prod"
echo "Installed to $INSTALL_DIR/victoria-metrics-prod"

# Install systemd service
cp "$SERVICE_FILE" /etc/systemd/system/victoriametrics.service
systemctl daemon-reload
systemctl enable victoriametrics
systemctl start victoriametrics

echo "=== Installation complete ==="
systemctl status victoriametrics --no-pager