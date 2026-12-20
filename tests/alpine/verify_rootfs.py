"""Check the standalone archive before publication, without extracting it."""
import argparse
import hashlib
from pathlib import PurePosixPath
import re
import tarfile

PROGRAMS = {
    "usr/bin/ovc",
    "usr/sbin/openvcp-manager",
    "usr/sbin/openvcp-agent-native",
    "usr/libexec/openvcp/openvcp-engine",
    "usr/libexec/openvcp/openvcp-bootstrap",
    "etc/init.d/openvcp-manager",
    "etc/init.d/openvcp-agent-native",
}
FILES = {"usr/share/openvcp/console/index.html", "usr/share/openvcp/schema.sql",
         "etc/alpine-release", "usr/lib/os-release"}
FORBIDDEN = {"init", "session-probe", "activation-code", "run/openvcp-activation.sha256", "run/boot-test.hash", "etc/openvcp/manager.jwt", "etc/openvcp/nodes.json",
             "etc/openvcp/compute.key", "etc/openvcp/manager.key", "run/manager.jwt"}
KEY = re.compile(rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=]{16}")


def verify(archive, custom):
    expected = PROGRAMS | FILES
    if custom:
        expected.update({"boot/config-openvcp", "etc/openvcp/kernel-release"})
    required = expected.copy()
    with tarfile.open(archive, "r|gz") as root:
        for entry in root:
            path = PurePosixPath(entry.name)
            name = str(path)
            if path.is_absolute() or ".." in path.parts:
                raise ValueError("unsafe archive path")
            # Alpine also ships a version file next to the PostgreSQL binaries.
            database = path.name == "PG_VERSION" and name not in {"usr/libexec/postgresql17/PG_VERSION", "usr/bin/PG_VERSION"}
            if name in FORBIDDEN or database or name.startswith(
                ("var/lib/openvcp/agent/", "var/lib/openvcp/lxc/", "run/postgresql/", "run/cli-test/")
            ):
                raise ValueError(f"unexpected runtime state: {name}")
            if name in expected:
                if name not in required:
                    raise ValueError(f"duplicate packaged file: {name}")
                if not entry.isfile() or not entry.size or entry.uid or entry.mode & 0o022:
                    raise ValueError(f"invalid packaged file: {name}")
                if name in PROGRAMS and not entry.mode & 0o111:
                    raise ValueError(f"not executable: {name}")
                required.discard(name)
            if entry.isfile():
                stream = root.extractfile(entry)
                # Alpine 3.23 GnuTLS embeds PEM data. Match the entire artifact
                # from run 50572228660 so a replacement is checked again.
                library = name == "usr/lib/libgnutls.so.30.43.0"
                digest = hashlib.sha256()
                found = False
                tail = b""
                while chunk := stream.read(65536):
                    if library:
                        digest.update(chunk)
                    data = tail + chunk
                    found = found or KEY.search(data) is not None
                    tail = data[-128:]
                if found and not (library and digest.hexdigest() ==
                    "7ca674aa6593ed668395ac10ac9910f3a5439975a9c75059411d10d2dc57ba8f"
                ):
                    raise ValueError(f"private key marker: {name}")
    if required:
        raise ValueError("missing files: " + ", ".join(sorted(required)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive")
    parser.add_argument("--custom-kernel", action="store_true")
    args = parser.parse_args()
    verify(args.archive, args.custom_kernel)
    print("Openvcp rootfs checks passed")
