"""Opt-in KVM boot of a trusted, disposable OpenVCP lab artifact on Linux."""
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile


def verify(directory):
    sums = (directory / "SHA256SUMS").read_text().splitlines()
    for name in ("vmlinuz-openvcp", "initramfs-openvcp-test"):
        path = directory / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"missing regular file: {name}")
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if [line for line in sums if line.endswith("  " + name)] != [digest + "  " + name]:
            raise ValueError(f"checksum mismatch: {name}")


def start(reader, writer):
    def receive():
        line = reader.readline(65536)
        if not line.endswith(b"\n"):
            raise ValueError("incomplete QMP response")
        return json.loads(line)

    if not isinstance(receive().get("QMP"), dict):
        raise ValueError("missing QMP greeting")
    for number, cmd in enumerate(("qmp_capabilities", "query-kvm", "cont"), 1):
        writer.write(json.dumps({"execute": cmd, "id": number}).encode() + b"\n")
        writer.flush()
        for _ in range(32):
            reply = receive()
            if "event" not in reply:
                break
        if reply.get("id") != number or "return" not in reply or "error" in reply:
            raise ValueError(f"invalid QMP reply for {cmd}")
        if cmd == "query-kvm":
            result = reply["return"]
            if result.get("present") is not True or result.get("enabled") is not True:
                raise ValueError("KVM unavailable or inactive")


NESTED_RESULTS = ("Openvcp nested KVM boot passed", "Openvcp unprivileged LXC lifecycle passed")


def check_console(log, nested=False):
    lines = log.splitlines()
    if "Openvcp standalone boot passed" not in lines or "Openvcp boot test aborted" in log:
        raise ValueError("guest did not complete the standalone boot")
    if nested and not set(NESTED_RESULTS).issubset(lines):
        raise ValueError("missing nested KVM or LXC evidence")
    kernel = next((line for line in lines if line.startswith("Kernel ")), "")
    if not kernel.endswith("-openvcp"):
        raise ValueError("expected the custom OpenVCP kernel")
    return kernel


def expired(*_):
    raise TimeoutError("KVM boot exceeded 180 seconds")


def run(directory):
    verify(directory)
    boot(directory, "init")


def boot(directory, init):
    if os.geteuid() == 0:
        raise PermissionError("run as a non-root test account with KVM access")
    with tempfile.TemporaryDirectory() as tmp:
        console = Path(tmp) / "serial.log"
        cmd = [
            "qemu-system-x86_64", "-machine", "q35,accel=kvm", "-cpu", "host",
            "-m", "2048", "-smp", "1", "-nodefaults", "-no-user-config", "-no-reboot",
            "-display", "none", "-monitor", "none", "-nic", "none",
            "-serial", f"file:{console}", "-qmp", "stdio", "-S",
            "-kernel", "vmlinuz-openvcp", "-initrd", "initramfs-openvcp-test",
            "-append", f"console=ttyS0 quiet rdinit=/{init} panic=-1",
        ]
        with subprocess.Popen(cmd, cwd=directory, stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE) as proc:
            signal.signal(signal.SIGALRM, expired)
            signal.alarm(180)
            try:
                start(proc.stdout, proc.stdin)
                print("QMP query-kvm: present=true enabled=true", flush=True)
                if proc.wait() != 0:
                    raise RuntimeError("machine exited abnormally")
            finally:
                signal.alarm(0)
                if proc.poll() is None:
                    proc.kill()
        log = console.read_text(errors="replace")
        nested = init == "nested-init"
        if nested and "Openvcp standalone boot passed" not in log.splitlines():
            print(log[-1200:])
        print(check_console(log, nested))
        if nested:
            print(*NESTED_RESULTS, sep="\n")
        print("Openvcp KVM boot passed")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python3 kvm_boot.py ARTIFACT_DIRECTORY")
    run(Path(sys.argv[1]))
