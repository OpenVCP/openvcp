#!/bin/sh
set -eu

test "$#" -eq 2 || {
    echo "usage: $0 LIVE_ROOTFS OUTPUT_SQUASHFS" >&2
    exit 2
}
rootfs=$(CDPATH= cd -- "$1" && pwd)
output=$2
test -x "$rootfs/usr/bin/ovsh-installer-gui" || {
    echo "live rootfs is missing ovsh-installer-gui" >&2
    exit 1
}
test -x "$rootfs/usr/bin/Xorg" || {
    echo "live rootfs is missing Xorg" >&2
    exit 1
}
test -x "$rootfs/usr/bin/xinit" || {
    echo "live rootfs is missing xinit" >&2
    exit 1
}
test -x "$rootfs/usr/bin/openbox" || {
    echo "live rootfs is missing Openbox" >&2
    exit 1
}

install -d -m 0755 "$rootfs/usr/share/openvcp/live/openbox"
install -m 0755 "$(dirname "$0")/live-init" "$rootfs/usr/share/openvcp/live/live-init"
install -m 0755 "$(dirname "$0")/xinitrc" "$rootfs/usr/share/openvcp/live/xinitrc"
install -m 0644 "$(dirname "$0")/openbox/rc.xml" "$rootfs/usr/share/openvcp/live/openbox/rc.xml"
mkdir -p "$(dirname "$output")"
rm -f "$output"
mksquashfs "$rootfs" "$output" -noappend -comp zstd -all-root
sha256sum "$output" > "$output.sha256"
