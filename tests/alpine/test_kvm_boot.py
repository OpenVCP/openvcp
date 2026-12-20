from io import BytesIO
import json
from pathlib import Path
import tempfile
import unittest

from kvm_boot import check_console, start, verify


def responses(state, seq=2):
    replies = [{"QMP": {}}, {"id": 1, "return": {}}, {"event": "STOP"},
               {"id": seq, "return": state}, {"event": "RESUME"}, {"id": 3, "return": {}}]
    return BytesIO(b"".join(json.dumps(r).encode() + b"\n" for r in replies))


class KvmBootTest(unittest.TestCase):
    def test_resume_after_confirmation(self):
        out = BytesIO()
        start(responses({"present": True, "enabled": True}), out)
        commands = [json.loads(line)["execute"] for line in out.getvalue().splitlines()]
        self.assertEqual(commands, ["qmp_capabilities", "query-kvm", "cont"])

    def test_no_emulation_fallback(self):
        for state in [{}, {"present": True, "enabled": False},
                      {"present": False, "enabled": True}, {"present": True, "enabled": 1}]:
            out = BytesIO()
            with self.subTest(state=state), self.assertRaises(ValueError):
                start(responses(state), out)
            self.assertNotIn(b'"cont"', out.getvalue())

    def test_wrong_reply(self):
        with self.assertRaises(ValueError):
            start(responses({"present": True, "enabled": True}, 99), BytesIO())

    def test_guest(self):
        kernel = "Kernel 6.18.68-openvcp"
        passed = "Openvcp standalone boot passed"
        self.assertEqual(check_console(kernel + "\r\n" + passed), kernel)
        for log in [kernel, "Kernel stock\n" + passed, kernel + "\nOpenvcp boot test aborted\n" + passed]:
            with self.assertRaises(ValueError):
                check_console(log)

    def test_nested_requires_both_probes(self):
        outer = "Kernel 6.18.68-openvcp\nOpenvcp standalone boot passed\n"
        vm = "Openvcp nested KVM boot passed\n"
        container = "Openvcp unprivileged LXC lifecycle passed\n"
        for partial in ["", vm, container]:
            with self.assertRaises(ValueError):
                check_console(outer + partial, nested=True)
        check_console(outer + vm + container, nested=True)

    def test_modified_kernel(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "vmlinuz-openvcp").write_bytes(b"changed")
            (root / "SHA256SUMS").write_text("0" * 64 + "  vmlinuz-openvcp\n")
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                verify(root)


if __name__ == "__main__":
    unittest.main()
