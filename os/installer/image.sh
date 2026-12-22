#!/bin/sh
# Offline installer. Only create regular files in a NEW private directory.
set -eu
umask 077
test "$#" = 2 || { echo "usage: image.sh TRUSTED_BUILD NEW_DIRECTORY" >&2; exit 2; }
src=$(cd "$1" && pwd)
for name in vmlinuz-openvcp initramfs-openvcp; do
    test -f "$src/$name" && test ! -L "$src/$name"
    (cd "$src"; sha256sum "$name" | grep -Fx -f SHA256SUMS)
done
mkdir -m 700 "$2"
cd "$2"
mkdir seed
openssl rand -hex 32 > activation-code
tr -d '\n' <activation-code | sha256sum | cut -d' ' -f1 >seed/pending
test "$(wc -c <activation-code)" -eq 65
cat >grub.cfg <<'GRUB'
search --no-floppy --file --set=root /openvcp/kernel
linux /openvcp/kernel console=tty0 console=ttyS0,115200 quiet rdinit=/init panic=-1
initrd /openvcp/initrd
boot
GRUB
grub-mkstandalone --modules="part_gpt fat linux search search_fs_file normal" -O x86_64-efi --locales="" --fonts="" -o BOOTX64.EFI "boot/grub/grub.cfg=grub.cfg"
truncate -s 768M esp
mformat -i esp -F -v OPENVCP ::
mmd -i esp ::/EFI ::/EFI/BOOT ::/openvcp
mcopy -i esp BOOTX64.EFI ::/EFI/BOOT/
mcopy -i esp "$src/vmlinuz-openvcp" ::/openvcp/kernel
mcopy -i esp "$src/initramfs-openvcp" ::/openvcp/initrd
truncate -s 2G state
mkfs.ext4 -q -L OPENVCPDATA -d seed state
truncate -s 2820M disk.tmp
sgdisk -o -n 1:2048:+768M -t 1:ef00 -n 2:0:+2048M -t 2:8300 disk.tmp
dd if=esp of=disk.tmp bs=1M seek=1 conv=notrunc,sparse status=none
dd if=state of=disk.tmp bs=1M seek=769 conv=notrunc,sparse status=none
sgdisk -v disk.tmp
mv disk.tmp openvcp.raw
sha256sum openvcp.raw > SHA256SUMS
rm esp state seed/pending grub.cfg BOOTX64.EFI
rmdir seed
echo "OpenVCP UEFI image: openvcp.raw. Protect activation-code separately."
