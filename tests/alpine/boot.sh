#!/bin/sh
set -eu
cd /out
sha256sum -c SHA256SUMS
timeout 240 qemu-system-x86_64 -machine q35,accel=tcg -cpu max -m 2048 -smp 2 \
  -nodefaults -no-reboot -display none -serial stdio -monitor none -nic none \
  -smbios type=1,manufacturer=Openvcp,product=Openvcp \
  -kernel vmlinuz-openvcp -initrd initramfs-openvcp-test \
  -append 'console=ttyS0 quiet rdinit=/init panic=-1' > /tmp/openvcp.log 2>&1 || {
    tail -80 /tmp/openvcp.log
    exit 1
  }
tail -30 /tmp/openvcp.log
grep -Fq "Openvcp runtime checks passed" /tmp/openvcp.log
grep -Fq "Openvcp authenticated CLI and RBAC passed" /tmp/openvcp.log
grep -Fq "Openvcp mTLS inventory passed" /tmp/openvcp.log
grep -Fq "Openvcp Rust disk inventory passed" /tmp/openvcp.log
grep -Fq "Openvcp local pool and audit passed" /tmp/openvcp.log
grep -Fq "Openvcp OpenRC service lifecycle passed" /tmp/openvcp.log
grep -Fq 'Openvcp standalone boot passed' /tmp/openvcp.log
