"""Exercise a fresh installation twice in an ephemeral overlay. No host disks."""
import json
import os
from pathlib import Path
import re
import secrets
import select
import shutil
import subprocess
import sys
import tempfile
import time


def boot(root, firmware, code, password, first):
    accel = os.environ.get("OPENVCP_TEST_ACCEL", "tcg")
    if accel not in {"kvm", "tcg"}:
        raise ValueError("invalid accelerator")
    deadline = time.monotonic() + 240
    cmd = ["qemu-system-x86_64", "-machine", "q35,accel=" + accel,
           "-cpu", "host" if accel == "kvm" else "max", "-m", "2048", "-smp", "1",
           "-nodefaults", "-no-user-config", "-no-reboot", "-nic", "none",
           "-display", "none", "-monitor", "none", "-serial", "stdio",
           "-drive", f"if=pflash,format=raw,readonly=on,file={firmware}",
           "-drive", "if=pflash,format=raw,file=vars.fd",
           "-drive", "if=virtio,format=qcow2,file=test.qcow2"]
    pending = bytearray()
    with subprocess.Popen(cmd, cwd=root, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        def expect(marker):
            while marker not in pending:
                if b"grub> " in pending:
                    raise RuntimeError("bootloader failure")
                if b"startup failed" in pending or (not first and b"Activation code:" in pending):
                    raise RuntimeError("unexpected bootstrap state")
                if not select.select([proc.stdout], [], [], max(0, deadline-time.monotonic()))[0]:
                    raise TimeoutError(marker)
                chunk = os.read(proc.stdout.fileno(), 4096)
                if not chunk:
                    raise RuntimeError("guest stopped before " + str(marker))
                pending.extend(chunk)
                if code in pending or password in pending:
                    raise RuntimeError("secret echoed by console")
            data, _, rest = pending.partition(marker)
            pending[:] = rest
            return bytes(data)

        def send(line):
            proc.stdin.write(line + b"\r")
            proc.stdin.flush()

        try:
            if first:
                expect(b"Activation code: ")
                send(b"0"*64)
                expect(b"Activation code: ")
                send(code)
                expect(b"first letter): ")
                send(b"owner")
                expect(b"max 72 bytes): ")
                send(password)
                expect(b"Confirm password: ")
                send(b"incorrect confirmation")
                expect(b"Activation code: ")
                send(code)
                expect(b"first letter): ")
                send(b"owner")
                expect(b"max 72 bytes): ")
                send(password)
                expect(b"Confirm password: ")
                send(password)
                expect(b"administrator created")
            expect(b"OpenVCP ready")
            expect(b"ovc> ")
            send(b"poweroff")
            expect(b"ovc> ")
            send(b"auth login owner")
            expect(b"Password: ")
            send(password)
            expect(b"ovc> ")
            # Read actual guest sysfs through the restricted console on both boots.
            for resource, name in ((b"st disk", "vda"), (b"net interface", "lo")):
                for action in (b"list", b"info " + name.encode()):
                    send(resource + b" " + action + b" --output json")
                    line = re.search(rb'^\[\{.*\}\]', expect(b"ovc> "), re.M)
                    rows = json.loads(line[0]) if line else []
                    matches = [row for row in rows if row.get("name") == name]
                    if len(matches) != 1 or (action != b"list" and len(rows) != 1):
                        raise RuntimeError("unexpected device inventory")
                    row = matches[0]
                    if name == "vda" and (row["sizeBytes"] != 2306 * 1024**2 or row["readOnly"]):
                        raise RuntimeError("wrong boot disk capacity or access")
                    if name == "lo" and (row["mtu"] <= 0 or row["ifIndex"] <= 0):
                        raise RuntimeError("invalid loopback interface")
            send(b"tui")
            expect(b"VCPUI")
            expect(b" > ")
            send(b"7")
            if b"boot-device" not in expect(b" > "):
                raise RuntimeError("system disk protection missing")
            send(b"q")
            expect(b"ovc> ")
            for kind in (b"st pool", b"net switch"):
                if first:
                    send(kind + b" create lab --yes")
                    if b"created" not in expect(b"ovc> "):
                        raise RuntimeError("driver creation failed: " + kind.decode())
                send(kind + b" list --output json")
                listing = expect(b"ovc> ")
                if b'"name":"lab"' not in listing or b'"status":"created"' not in listing:
                    raise RuntimeError("driver inventory failed: " + kind.decode())
            send(b"net interface info ovcp-lab --output json")
            if b'"name":"ovcp-lab"' not in expect(b"ovc> "):
                raise RuntimeError("isolated Linux bridge missing")
            send(b"audit list --output json")
            audit = expect(b"ovc> ")
            if any(audit.count(key) != 2 for key in (b"switch.create", b"pool.create")):
                raise RuntimeError("missing request or result audit")
            if audit.count(b"bootstrap.admin") != 1:
                raise RuntimeError("expected one bootstrap audit record")
            for _ in range(35):
                send(b"ns list --output json")
                data = expect(b"ovc> ")
                match = re.search(rb'^\[\{.*\}\]', data, re.M)
                if match and json.loads(match[0])[0]["status"] == "ONLINE":
                    node = json.loads(match[0])[0]["node"]
                    break
                time.sleep(1)
            else:
                raise RuntimeError("node offline")
            send(b"poweroff")
            expect(b"OpenVCP shutdown complete")
            if proc.wait(timeout=30):
                raise RuntimeError("unclean shutdown")
            return node
        finally:
            if proc.poll() is None:
                proc.kill()


if __name__ == "__main__":
    if os.geteuid() == 0:
        sys.exit("use an unprivileged account")
    image, firmware, variables = map(lambda p: Path(p).resolve(), sys.argv[1:])
    code = (image / "activation-code").read_bytes().strip()
    if not re.fullmatch(rb"[0-9a-f]{64}", code):
        sys.exit("invalid activation file")
    password = secrets.token_hex(20).encode()
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        shutil.copyfile(variables, root / "vars.fd")
        subprocess.run(["qemu-img", "create", "-q", "-f", "qcow2", "-F", "raw",
                        "-b", image / "openvcp.raw", root / "test.qcow2"], check=True)
        node = boot(root, firmware, code, password, True)
        print("OpenVCP activation passed", flush=True)
        if boot(root, firmware, code, password, False) != node:
            sys.exit("node identity changed")
        print("OpenVCP persistent login, audit and node identity passed")
