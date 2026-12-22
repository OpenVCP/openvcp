#!/bin/sh
# Build the OpenVCP OS installer image from trusted artifacts.
set -eu
test "$#" = 2 || { echo "usage: $0 ARTIFACT_DIR NEW_OUTPUT_DIR" >&2; exit 2; }
src=$(cd "$1" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
"$here/../boot/verify-assets.sh"
for platform in i386-pc x86_64-efi; do
    test -d "/usr/lib/grub/$platform" || { echo "missing GRUB $platform" >&2; exit 1; }
done
for file in vmlinuz-openvcp initramfs-openvcp initramfs-openvcp-test initramfs-openvcp-installer openvcp-rootfs.tar.gz openvcp-installer.squashfs; do
    test -s "$src/$file" && test ! -L "$src/$file" || exit 1
    (cd "$src"; sha256sum "$file" | grep -Fx -f SHA256SUMS)
done
mkdir "$2"
out=$(cd "$2" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/boot/grub"
cp "$here/grub.cfg" "$stage/boot/grub/"
printf 'OpenVCP OS installation media\n' > "$stage/boot/.openvcp-install-media"
mkdir -p "$stage/boot/grub/themes/openvcp"
cp "$here/../boot/grub/themes/openvcp/theme.txt" "$stage/boot/grub/themes/openvcp/"
cp "$here/../boot/grub/themes/openvcp/logo_openvcp.png" "$stage/boot/grub/themes/openvcp/"
cp "$here/../boot/grub/themes/openvcp/background.png" "$stage/boot/grub/themes/openvcp/"
for selection_asset in selection_nw.png selection_n.png selection_ne.png selection_w.png selection_c.png selection_e.png selection_sw.png selection_s.png selection_se.png; do
    cp "$here/../boot/grub/themes/openvcp/$selection_asset" "$stage/boot/grub/themes/openvcp/"
done
mkdir -p "$stage/boot/grub/themes/openvcp/fonts"
cp "$here/../boot/grub/themes/openvcp/fonts/openvcp-console.pf2" "$stage/boot/grub/themes/openvcp/fonts/"
cp "$src/vmlinuz-openvcp" "$src/initramfs-openvcp" "$src/initramfs-openvcp-test" "$src/initramfs-openvcp-installer" "$src/openvcp-rootfs.tar.gz" "$src/openvcp-installer.squashfs" "$stage/boot/"
(
    cd "$stage/boot"
    sha256sum vmlinuz-openvcp initramfs-openvcp initramfs-openvcp-test initramfs-openvcp-installer openvcp-rootfs.tar.gz openvcp-installer.squashfs > SHA256SUMS
)
cd "$out"
version=${OPENVCP_VERSION:-0.1.0}
image="openvcp-${version}-x86_64-installer.iso"
grub-mkrescue --modules="all_video gfxterm gfxmenu png font iso9660 search search_fs_file search_fs_uuid linux normal part_gpt part_msdos fat ext2 chain" --fonts="unicode" \
    --product-name="OpenVCP OS" --product-version="$version" \
    -o "$image" "$stage" -- -volid OPENVCP
sha256sum "$image" > SHA256SUMS
