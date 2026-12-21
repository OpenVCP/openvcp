#!/bin/sh
# Install native OpenVCP components on an Alpine based appliance.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
COMPONENT=${1:-full}

test -f /etc/alpine-release || { echo "OpenVCP installation requires Alpine Linux" >&2; exit 1; }
test "$(id -u)" -eq 0 || { echo "Run this installer as root" >&2; exit 1; }

install_manager() {
    install -d -m 0755 /usr/sbin /usr/libexec/openvcp /etc/openvcp
    install -m 0755 "$ROOT/dist/openvcp-manager" /usr/sbin/openvcp-manager
    install -m 0755 "$ROOT/dist/openvcp-agent" /usr/sbin/openvcp-agent-native
    install -m 0755 "$ROOT/target/release/openvcp-engine" /usr/libexec/openvcp/openvcp-engine
}

install_cli() {
    install -d -m 0755 /usr/bin
    install -m 0755 "$ROOT/dist/ovc" /usr/bin/ovc
    install -m 0755 "$ROOT/ovsh/target/release/ovsh" /usr/bin/ovsh
    install -m 0755 "$ROOT/ovsh/target/release/ovsh-installer" /usr/bin/ovsh-installer
}

install_services() {
    install -d -m 0755 /etc/init.d /etc/conf.d
    for service in openvcp-manager openvcp-agent-native openvcp-driver; do
        test -f "$ROOT/os/alpine/openrc/$service.initd" || continue
        install -m 0755 "$ROOT/os/alpine/openrc/$service.initd" "/etc/init.d/$service"
    done
    for config in "$ROOT"/os/alpine/openrc/*.confd; do
        test -f "$config" || continue
        install -m 0640 "$config" "/etc/conf.d/$(basename "$config" .confd)"
    done
}

case "$COMPONENT" in
    manager|full) install_manager ;;
    cli|full) install_cli ;;
    services|full) install_services ;;
    *) echo "Usage: $0 [manager|cli|services|full]" >&2; exit 2 ;;
esac

echo "Native OpenVCP installation completed for: $COMPONENT"
