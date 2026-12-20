"""Append a test-only overlay to a verified ramdisk. Never modify the input."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from kvm_boot import boot, verify


def overlay(source, target):
    verify(source)
    kernel = source / "vmlinuz-openvcp"
    original = source / "initramfs-openvcp-test"
    (target / kernel.name).symlink_to(kernel)
    payload = target / "nested"
    payload.mkdir(mode=0o755)
    for name, path in (("kernel", kernel), ("initrd", original)):
        shutil.copyfile(path, payload / name)
        (payload / name).chmod(0o644)
    with subprocess.Popen(["gzip", "-dc", original], stdout=subprocess.PIPE) as unzip:
        result = subprocess.run(["cpio", "-i", "--to-stdout", "init", "./init"],
                                stdin=unzip.stdout, capture_output=True, check=True)
        unzip.stdout.close()
        if unzip.wait():
            raise ValueError("invalid initramfs")
    marker = b"\novc version\n"
    if result.stdout.count(marker) != 1:
        raise ValueError("unrecognized lab init")
    init = target / "nested-init"
    init.write_bytes(result.stdout.replace(marker, b"\n/bin/sh /nested/probe.sh" + marker))
    init.chmod(0o755)
    shutil.copyfile(Path(__file__).with_name("nested-probe.sh"), payload / "probe.sh")
    with (target / original.name).open("wb") as out:
        with original.open("rb") as stream:
            shutil.copyfileobj(stream, out)
        out.write(bytes(1) * (-out.tell() % 4))
        out.flush()
        subprocess.run(["cpio", "-o", "-H", "newc", "--owner=0:0"], cwd=target,
                       input=b"nested-init\nnested\nnested/probe.sh\nnested/kernel\nnested/initrd\n",
                       stdout=out, check=True)


if __name__ == "__main__":
    if os.geteuid() == 0:
        sys.exit("run unprivileged")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        overlay(Path(sys.argv[1]).resolve(), root)
        boot(root, "nested-init")
