import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("verify_release", Path(__file__).with_name("verify-release.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ReleaseValidationTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.files = self.root / "files"
        self.files.mkdir()
        self.source = self.root / "version.json"
        self.v = "2.99.0"
        self.source.write_text(json.dumps({"version": self.v}))
        (self.files / "SOURCE_COMMIT").write_text("a" * 40 + "\n")
        (self.files / "version.json.sig").write_text("fixture, not a signature")
        (self.files / "NOTES.md").write_text("Test")
        v = self.v
        names = {
            "windows": f"ArefiITPraxis-Setup-{v}.exe",
            "mac": f"ArefiITPraxis-{v}-macOS.zip",
            "linux-deb": f"arefi-itpraxis_{v}_amd64.deb",
            "linux-deb-arm64": f"arefi-itpraxis_{v}_arm64.deb",
            "linux-tar": f"arefi-itpraxis-{v}-linux-amd64.tar.gz",
        }
        downloads = {}
        for platform, name in names.items():
            path = self.files / name
            path.write_bytes(platform.encode())
            downloads[platform] = {"url": f"{module.REPO}/v{v}/{name}", "sha256": module.sha256(path), "size": path.stat().st_size}
        self.manifest = {"version": v, "downloads": downloads}
        self.write_manifest()
        self.web = self.files / f"ArefiITPraxis-{v}-WebApp.zip"
        self.web.write_bytes(b"web archive")
        (self.files / "WEBAPP.sha256").write_text(module.sha256(self.web) + "\n")

    def write_manifest(self):
        (self.files / "version.json").write_text(json.dumps(self.manifest))

    def test_valid(self):
        self.assertEqual(module.verify(self.files, self.source), self.v)

    def test_wrong_version(self):
        self.source.write_text('{"version":"2.98.0"}')
        with self.assertRaisesRegex(ValueError, "does not match"):
            module.verify(self.files, self.source)

    def test_invalid_source(self):
        (self.files / "SOURCE_COMMIT").write_text("main")
        with self.assertRaisesRegex(ValueError, "full source commit"):
            module.verify(self.files, self.source)

    def test_missing_source(self):
        (self.files / "SOURCE_COMMIT").unlink()
        with self.assertRaises(FileNotFoundError):
            module.verify(self.files, self.source)

    def test_altered_web_archive(self):
        self.web.write_bytes(b"modified")
        with self.assertRaisesRegex(ValueError, "WebApp archive"):
            module.verify(self.files, self.source)

    def test_wrong_asset_size(self):
        self.manifest["downloads"]["windows"]["size"] += 1
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, "incorrect size"):
            module.verify(self.files, self.source)

    def test_wrong_hash(self):
        self.manifest["downloads"]["windows"]["sha256"] = "0" * 64
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, "Incorrect hash"):
            module.verify(self.files, self.source)

    def test_unexpected_old_asset(self):
        (self.files / "old.zip").write_bytes(b"stale")
        with self.assertRaisesRegex(ValueError, "stale"):
            module.verify(self.files, self.source)

    def test_url_wrong_version(self):
        self.manifest["downloads"]["mac"]["url"] = self.manifest["downloads"]["mac"]["url"].replace(self.v, "2.98.0")
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, "Wrong URL"):
            module.verify(self.files, self.source)


if __name__ == "__main__":
    unittest.main()
