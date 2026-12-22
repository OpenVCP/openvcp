#!/bin/sh
set -eu
test "$#" = 2 || { echo "usage: qcow2.sh TRUSTED_BUILD NEW_DIRECTORY" >&2; exit 2; }
root=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
trusted=$(CDPATH= cd -- "$1" && pwd)
mkdir -p "$2"
output=$(CDPATH= cd -- "$2" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sh "$root/image.sh" "$trusted" "$work/image"
qemu-img convert -f raw -O qcow2 -c "$work/image/openvcp.raw" "$output/openvcp-0.1.0-x86_64.qcow2"
qemu-img info "$output/openvcp-0.1.0-x86_64.qcow2"
sha256sum "$output/openvcp-0.1.0-x86_64.qcow2" > "$output/SHA256SUMS"
echo "OpenVCP QCOW2 appliance: $output/openvcp-0.1.0-x86_64.qcow2"
