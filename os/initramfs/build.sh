#!/bin/sh
set -eu
umask 022
test "$#" -eq 2 || { echo "usage: $0 ROOTFS_DIR OUTPUT_INITRAMFS" >&2; exit 2; }
rootfs=$(CDPATH= cd -- "$1" && pwd)
output=$2
outdir=$(dirname -- "$output")
mkdir -p "$outdir"
test ! -e "$output" || { echo "output already exists: $output" >&2; exit 1; }
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp -a "$rootfs"/. "$stage"/
mkdir -p "$stage/proc" "$stage/sys" "$stage/dev/pts" "$stage/run"
install -m 0755 "$(dirname -- "$0")/init" "$stage/init"
printf '%s\n' 'NAME="OpenVCP OS"' 'ID=openvcp' 'ID_LIKE=alpine' 'PRETTY_NAME="OpenVCP OS"' > "$stage/etc/os-release"
printf '%s\n' 'OpenVCP OS' > "$stage/etc/issue"
command -v cpio >/dev/null || { echo "cpio is required" >&2; exit 1; }
(
    cd "$stage"
    find . -print0 | cpio --null -o -H newc
) | gzip -1 > "$output"
sha256sum "$output" > "$output.sha256"
echo "OpenVCP initramfs generated: $output"

