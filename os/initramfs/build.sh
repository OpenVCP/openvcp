#!/bin/sh
set -eu
umask 022
test "$#" -eq 5 || { echo "usage: $0 ROOTFS_DIR OVC_BIN OVSH_BIN INSTALLER_BIN OUTPUT_INITRAMFS" >&2; exit 2; }
rootfs=$(CDPATH= cd -- "$1" && pwd)
ovc=$2
ovsh=$3
installer=$4
output=$5
gui=${OVSH_INSTALLER_GUI_BIN:-}
for file in "$ovc" "$ovsh" "$installer"; do
    test -f "$file" && test ! -L "$file" || { echo "missing regular binary: $file" >&2; exit 1; }
done
outdir=$(dirname -- "$output")
mkdir -p "$outdir"
test ! -e "$output" || { echo "output already exists: $output" >&2; exit 1; }
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp -a "$rootfs"/. "$stage"/
mkdir -p "$stage/proc" "$stage/sys" "$stage/dev/pts" "$stage/run" "$stage/usr/bin" "$stage/etc/openvcp" "$stage/usr/share/openvcp"
install -m 0755 "$(dirname -- "$0")/init" "$stage/init"
install -m 0755 "$ovc" "$stage/usr/bin/ovc"
install -m 0755 "$ovsh" "$stage/usr/bin/ovsh"
install -m 0755 "$installer" "$stage/usr/bin/ovsh-installer"
if [ -n "$gui" ]; then
    test -f "$gui" && test ! -L "$gui" || { echo "missing graphical installer binary: $gui" >&2; exit 1; }
    install -m 0755 "$gui" "$stage/usr/bin/ovsh-installer-gui"
fi
printf '%s\n' 'NAME="OpenVCP OS"' 'ID=openvcp' 'ID_LIKE=alpine' 'PRETTY_NAME="OpenVCP OS"' > "$stage/etc/os-release"
printf '%s\n' 'OpenVCP OS' > "$stage/etc/issue"
command -v cpio >/dev/null || { echo "cpio is required" >&2; exit 1; }
(
    cd "$stage"
    find . -print0 | cpio --null -o -H newc
) | gzip -1 > "$output"
sha256sum "$output" > "$output.sha256"
echo "OpenVCP initramfs generated: $output"

