#!/bin/bash

set -e

ZONE="public"
PORTS=("443/tcp" "8443/tcp" "8080/tcp")

echo "==> Verificando firewalld..."
systemctl enable --now firewalld

echo "==> Liberando portas..."

for PORT in "${PORTS[@]}"; do
    firewall-cmd --permanent --zone="$ZONE" --add-port="$PORT"
done

echo "==> Recarregando firewall..."
firewall-cmd --reload

echo
echo "==> Portas liberadas:"
firewall-cmd --zone="$ZONE" --list-ports
