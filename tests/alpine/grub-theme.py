#!/usr/bin/env python3
"""Boot the ISO long enough to capture the real GRUB framebuffer."""
from __future__ import annotations

import argparse
from pathlib import Path
import socket
import subprocess
import tempfile
import time


def qmp(sock: socket.socket, command: dict) -> dict:
    sock.sendall((__import__("json").dumps(command) + "\n").encode())
    data = b""
    while b"\n" not in data:
        data += sock.recv(65536)
    return __import__("json").loads(data.splitlines()[0])


def wait_socket(path: Path) -> socket.socket:
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        if path.exists():
            sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            sock.connect(str(path))
            sock.recv(65536)
            return sock
        time.sleep(0.1)
    raise TimeoutError("QMP socket was not created")


def read_ppm(path: Path) -> tuple[int, int, bytes]:
    data = path.read_bytes()
    magic, geometry, maximum, payload = data.split(b"\n", 3)
    if magic != b"P6" or maximum != b"255":
        raise ValueError("GRUB screenshot is not a binary PPM")
    width, height = geometry.split()
    return int(width), int(height), payload


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("iso", type=Path)
    parser.add_argument("screenshot", type=Path)
    parser.add_argument("--uefi-code", type=Path)
    args = parser.parse_args()
    args.screenshot.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as directory:
        qmp_path = Path(directory) / "qmp.sock"
        command = [
            "qemu-system-x86_64", "-machine", "q35", "-m", "512",
            "-nodefaults", "-device", "VGA", "-cdrom", str(args.iso),
            "-boot", "order=d", "-display", "none", "-serial", "null",
            "-monitor", "none", "-no-reboot", "-qmp",
            f"unix:{qmp_path},server=on,wait=off",
        ]
        if args.uefi_code:
            vars_path = Path(directory) / "OVMF_VARS.fd"
            vars_template = Path("/usr/share/OVMF/OVMF_VARS_4M.fd")
            vars_path.write_bytes(vars_template.read_bytes())
            command += [
                "-drive", f"if=pflash,format=raw,readonly=on,file={args.uefi_code}",
                "-drive", f"if=pflash,format=raw,file={vars_path}",
            ]
        process = subprocess.Popen(command)
        try:
            sock = wait_socket(qmp_path)
            qmp(sock, {"execute": "qmp_capabilities"})
            qmp(sock, {"execute": "cont"})
            time.sleep(5)
            qmp(sock, {"execute": "screendump", "arguments": {"filename": str(args.screenshot)}})
            time.sleep(0.5)
            qmp(sock, {"execute": "quit"})
            sock.close()
            process.wait(timeout=10)
        finally:
            if process.poll() is None:
                process.kill()
        width, height, payload = read_ppm(args.screenshot)
        if width < 640 or height < 480 or len(payload) < width * height * 3:
            raise ValueError("GRUB screenshot has an invalid resolution")
        pixels = [payload[index:index + 3] for index in range(0, len(payload), 3)]
        if len(set(pixels)) < 8:
            raise ValueError("GRUB screenshot is visually empty")
        blue_pixels = sum(1 for red, green, blue in pixels if blue > red and green >= red)
        if blue_pixels < 100:
            raise ValueError("GRUB screenshot does not contain the blue boot palette")
    print(f"GRUB graphical theme rendered: {args.screenshot} ({width}x{height})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
