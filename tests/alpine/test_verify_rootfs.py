from io import BytesIO
import tarfile
import tempfile
import unittest

from verify_rootfs import FILES, PROGRAMS, verify


class RootfsTest(unittest.TestCase):
    def check(self, extra=None, custom=False, mode=0o755):
        with tempfile.NamedTemporaryFile() as archive:
            with tarfile.open(archive.name, "w:gz") as root:
                files = dict.fromkeys(PROGRAMS | FILES, b"fixture")
                files.update(extra or {})
                for name, data in files.items():
                    entry = tarfile.TarInfo("./" + name)
                    entry.size = len(data)
                    entry.mode = mode
                    root.addfile(entry, BytesIO(data))
            verify(archive.name, custom)

    def test_reference(self):
        self.check({"usr/libexec/postgresql17/PG_VERSION": b"17"})

    def test_kernel(self):
        with self.assertRaisesRegex(ValueError, "missing files"):
            self.check(custom=True)
        self.check({"etc/openvcp/kernel-release": b"test", "boot/config-openvcp": b"test"}, True)

    def test_permissions(self):
        for mode in [0o644, 0o777]:
            with self.subTest(mode=mode), self.assertRaises(ValueError):
                self.check(mode=mode)

    def test_runtime_state(self):
        for path in ["init", "session-probe", "activation-code", "run/openvcp-activation.sha256", "run/boot-test.hash", "run/cli-test/password", "etc/openvcp/manager.jwt", "data/PG_VERSION",
                     "var/lib/openvcp/agent/id", "var/lib/openvcp/lxc/probe/config", "../x"]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.check({path: b"test"})

    def test_split_marker(self):
        marker = b"-----BEGIN " + b"OPENSSH PRIVATE KEY-----\n" + b"A" * 32
        for path in ["etc/extra", "usr/lib/libgnutls.so.30.43.0"]:
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "private key marker"):
                self.check({path: b"x" * 65530 + marker})


if __name__ == "__main__":
    unittest.main()
