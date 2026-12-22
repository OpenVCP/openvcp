#!/bin/sh
set -eu

test "$#" -eq 4 || {
    echo "usage: $0 ROOTFS MODULES INIT OUTPUT" >&2
    exit 2
}

rootfs=$1
modules=$2
init=$3
output=$4
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

mkdir -p "$stage/bin" "$stage/etc" "$stage/lib" "$stage/dev" \
    "$stage/proc" "$stage/sys" "$stage/run/media" "$stage/run/live"
cp -L "$rootfs/bin/busybox" "$stage/bin/busybox"
for applet in ash cat gzip insmod mkdir mount sleep switch_root; do
    ln -s busybox "$stage/bin/$applet"
done
cp -L "$rootfs/lib/ld-musl-x86_64.so.1" "$rootfs/lib/libc.musl-x86_64.so.1" "$stage/lib/"
printf '%s\n' 'NAME="OpenVCP OS"' 'ID=openvcp' 'ID_LIKE=alpine' 'PRETTY_NAME="OpenVCP OS"' > "$stage/etc/os-release"
cp "$init" "$stage/init"
chmod 0755 "$stage/init"

release=$(find "$modules" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | head -n 1)
test -n "$release"
module_root="$stage/lib/modules/$release"
mkdir -p "$module_root/kernel"
for module in \
    drivers/virtio/virtio_pci_modern_dev.ko.gz \
    drivers/virtio/virtio_pci.ko.gz \
    drivers/block/virtio_blk.ko.gz \
    drivers/cdrom/cdrom.ko.gz \
    drivers/scsi/sr_mod.ko.gz \
    fs/isofs/isofs.ko.gz \
    drivers/block/loop.ko.gz \
    fs/squashfs/squashfs.ko.gz; do
    if test -f "$modules/kernel/$module"; then
        mkdir -p "$module_root/kernel/$(dirname "$module")"
        cp "$modules/kernel/$module" "$module_root/kernel/$module"
    fi
done

mkdir -p "$(dirname "$output")"
(cd "$stage" && find . -print0 | cpio --null -o -H newc) | gzip -1c > "$output"
