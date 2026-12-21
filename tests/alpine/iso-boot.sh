#!/bin/sh
# Boot read-only optical media. No hard disk, firmware writes or network.
set -eu
cd "${1:?ISO directory required}"
iso=${OPENVCP_ISO_NAME:-openvcp-0.1.0-x86_64-installer.iso}
sha256sum -c SHA256SUMS
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
boot() {
    timeout 300 qemu-system-x86_64 -machine q35,accel=tcg -cpu max -m 2048 -smp 1 \
        -nodefaults -device VGA -no-user-config -no-reboot -display none -monitor none -nic none \
        -serial stdio -boot order=d -cdrom "$iso" "$@" > "$tmp/serial" 2>&1 || {
        tail -25 "$tmp/serial"
        exit 1
    }
    grep -F 'OpenVCP lab boot' "$tmp/serial"
    grep -F "Openvcp OpenRC service lifecycle passed" "$tmp/serial"
    grep -F 'Openvcp standalone boot passed' "$tmp/serial"
}
echo 'OpenVCP BIOS'
boot
if [ -n "${2:-}" ]; then
    echo 'OpenVCP UEFI'
    boot -drive "if=pflash,unit=0,format=raw,readonly=on,file=$2"
fi
