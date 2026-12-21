#!/bin/sh
# Build an optical diagnostic image from trusted lab artifacts only.
set -eu
test "$#" = 2 || { echo "usage: $0 ARTIFACT_DIR NEW_OUTPUT_DIR" >&2; exit 2; }
src=$(cd "$1" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
"$here/../boot/verify-assets.sh"
for platform in i386-pc x86_64-efi; do
    test -d "/usr/lib/grub/$platform" || { echo "missing GRUB $platform" >&2; exit 1; }
done
for file in vmlinuz-openvcp initramfs-openvcp-test; do
    test -s "$src/$file" && test ! -L "$src/$file" || exit 1
    (cd "$src"; sha256sum "$file" | grep -Fx -f SHA256SUMS)
done
mkdir "$2"
out=$(cd "$2" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/boot/grub"
cp "$here/grub.cfg" "$stage/boot/grub/"
mkdir -p "$stage/boot/grub/themes/openvcp"
cp "$here/../boot/grub/themes/openvcp/theme.txt" "$stage/boot/grub/themes/openvcp/"
cp "$here/../boot/assets/logo_openvcp.png" "$stage/boot/grub/themes/openvcp/"
cp "$src/vmlinuz-openvcp" "$src/initramfs-openvcp-test" "$stage/boot/"
cd "$out"
grub-mkrescue -o openvcp-lab-x86_64.iso "$stage" -- -volid OPENVCP
sha256sum openvcp-lab-x86_64.iso > SHA256SUMS
