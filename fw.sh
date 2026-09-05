#!/bin/bash

set -e

ZONE="public"
PORTS=("80/tcp" "443/tcp" "8080/tcp" "8443/tcp")

echo "==> Verificando firewalld..."
systemctl enable --now firewalld

echo "==> Liberando portas para 0.0.0.0/0..."

for PORT in "${PORTS[@]}"; do
    firewall-cmd --permanent --zone="$ZONE" --add-port="$PORT"
done

echo "==> Liberando acesso localhost..."

for PORT in "${PORTS[@]}"; do
    PORT_NUMBER="${PORT%/*}"

    firewall-cmd --permanent --zone="$ZONE" \
        --add-rich-rule="rule family=\"ipv4\" source address=\"127.0.0.1/32\" port port=\"$PORT_NUMBER\" protocol=\"tcp\" accept"
done

echo "==> Recarregando firewalld..."
firewall-cmd --reload

echo
echo "==> Configuração atual:"
firewall-cmd --zone="$ZONE" --list-all
