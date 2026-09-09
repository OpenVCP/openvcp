#!/bin/bash
set -euo pipefail

OTEL_VERSION="0.112.0"
OTEL_ARCH="linux_amd64"
OTEL_URL="https://github.com/open-telemetry/opentelemetry-collector-releases/releases/download/v${OTEL_VERSION}/otelcol-contrib_${OTEL_VERSION}_${OTEL_ARCH}.tar.gz"
INSTALL_DIR="/usr/local/bin"
CONFIG_DIR="/etc/otelcol"
DATA_DIR="/var/lib/otelcol"
LOG_DIR="/var/log/otelcol"
SERVICE_FILE="/opt/openvcp/observability/otelcol/otelcol.service"
CONFIG_FILE="/opt/openvcp/observability/otelcol/otelcol-config.yaml"
USER="otelcol"

echo "=== Installing OpenTelemetry Collector Contrib v${OTEL_VERSION} ==="

# Create user
if ! id "$USER" &>/dev/null; then
    useradd --system --no-create-home --shell /usr/sbin/nologin "$USER"
    echo "Created user: $USER"
fi

# Create directories
mkdir -p "$CONFIG_DIR" "$DATA_DIR" "$LOG_DIR"
chown -R "$USER:$USER" "$DATA_DIR" "$LOG_DIR" "$CONFIG_DIR"

# Download and install
cd /tmp
echo "Downloading OpenTelemetry Collector Contrib..."
wget -q "$OTEL_URL" -O otelcol.tar.gz
tar -xzf otelcol.tar.gz
cp otelcol-contrib "$INSTALL_DIR/"
chmod +x "$INSTALL_DIR/otelcol-contrib"
echo "Installed to $INSTALL_DIR/otelcol-contrib"

# Install config
cp "$CONFIG_FILE" "$CONFIG_DIR/config.yaml"
chown "$USER:$USER" "$CONFIG_DIR/config.yaml"

# Install systemd service
cp "$SERVICE_FILE" /etc/systemd/system/otelcol.service
systemctl daemon-reload
systemctl enable otelcol
systemctl start otelcol

echo "=== Installation complete ==="
systemctl status otelcol --no-pager