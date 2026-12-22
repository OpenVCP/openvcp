#!/usr/bin/env python3
"""Install the real OpenVCP ISO into a disposable empty disk and boot it."""
import os
from pathlib import Path
import shutil
import select
import subprocess
import sys
import tempfile
import time


def run(command, **kwargs):
    return subprocess.run(command, check=True, text=True, **kwargs)


def wait_for(stream, marker, timeout=180):
    deadline = time.monotonic() + timeout
    data = bytearray()
    while time.monotonic() < deadline:
        ready, _, _ = select.select([stream], [], [], 1)
        if not ready:
            continue
        chunk = os.read(stream.fileno(), 4096)
        if chunk:
            data.extend(chunk)
            if marker in data:
                return bytes(data)
        else:
            time.sleep(0.1)
    raise RuntimeError(f"timeout waiting for {marker!r}; output={data[-4000:]!r}")


def main():
    if len(sys.argv) not in (2, 4):
        raise SystemExit("usage: iso-install-e2e.py INSTALLER_ISO [OVMF_CODE OVMF_VARS]")
    iso = Path(sys.argv[1]).resolve()
    if not iso.is_file():
        raise SystemExit(f"ISO not found: {iso}")
    firmware = Path(sys.argv[2]).resolve() if len(sys.argv) == 4 else None
    variables = Path(sys.argv[3]).resolve() if len(sys.argv) == 4 else None
    with tempfile.TemporaryDirectory(prefix="openvcp-install-e2e-") as directory:
        root = Path(directory)
        boot = root / "boot"
        run(["xorriso", "-osirrox", "on", "-indev", str(iso), "-extract", "/boot", str(boot)])
        required = [
            "vmlinuz-openvcp",
            "initramfs-openvcp",
            "initramfs-openvcp-installer",
            "openvcp-rootfs.tar.gz",
            "SHA256SUMS",
        ]
        for name in required:
            path = boot / name
            if not path.is_file() or path.stat().st_size == 0:
                raise RuntimeError(f"ISO missing installation artifact: {name}")
        run(["sha256sum", "-c", "SHA256SUMS"], cwd=boot)
        marker = boot / ".openvcp-install-media"
        grub_cfg = boot / "grub" / "grub.cfg"
        if not marker.is_file() or not grub_cfg.is_file():
            raise RuntimeError("ISO media marker or GRUB configuration is missing")
        grub_text = grub_cfg.read_text()
        for required_text in (
            "search --no-floppy --file --set=root /boot/.openvcp-install-media",
            "search --no-floppy --label OPENVCP-EFI --set=local_efi",
            "initrd /boot/initramfs-openvcp-installer",
        ):
            if required_text not in grub_text:
                raise RuntimeError(f"GRUB media resolution contract missing: {required_text}")
        listing = subprocess.check_output(
            ["sh", "-c", "gzip -dc initramfs-openvcp-installer | cpio -t"],
            cwd=boot,
            text=True,
            stderr=subprocess.STDOUT,
        )
        for name in ("installer-assets/openvcp-rootfs.tar.gz", "installer-assets/init-standalone", "usr/bin/ovsh-installer"):
            if name not in listing:
                raise RuntimeError(f"installer initramfs missing {name}")
        disk = root / "install.qcow2"
        run(["qemu-img", "create", "-q", "-f", "qcow2", str(disk), "8G"])
        password = b"OpenVCP-E2E-password-2026\n"
        command = [
            "qemu-system-x86_64", "-machine", "q35,accel=tcg", "-m", "2048", "-smp", "2",
            "-nographic", "-monitor", "none", "-no-reboot", "-serial", "stdio", "-drive", f"file={disk},if=virtio,format=qcow2",
            "-kernel", str(boot / "vmlinuz-openvcp"), "-initrd", str(boot / "initramfs-openvcp-installer"),
            "-append", "console=ttyS0,115200 rdinit=/init openvcp.mode=lab openvcp.auto-install=/dev/vda panic=-1 loglevel=4",
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as process:
            output = wait_for(process.stdout, b"OpenVCP administrator password: ")
            process.stdin.write(password)
            process.stdin.flush()
            output += wait_for(process.stdout, b"OpenVCP persistent installation completed", timeout=300)
            process.kill()
        (root / "install.log").write_bytes(output)
        if firmware and variables:
            vars_copy = root / "OVMF_VARS.fd"
            shutil.copyfile(variables, vars_copy)
            boot_command = [
                "qemu-system-x86_64", "-machine", "q35,accel=tcg", "-m", "2048", "-smp", "2",
                "-nographic", "-monitor", "none", "-no-reboot", "-serial", "stdio", "-drive", f"file={disk},if=virtio,format=qcow2",
                "-drive", f"if=pflash,format=raw,readonly=on,file={firmware}",
                "-drive", f"if=pflash,format=raw,file={vars_copy}",
            ]
            with subprocess.Popen(boot_command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as process:
                output = wait_for(process.stdout, b"OpenVCP | standalone", timeout=180)
                process.kill()
            (root / "first-boot.log").write_bytes(output)
        print("OpenVCP ISO persistent installation passed")


if __name__ == "__main__":
    main()
