"""Fail closed unless release artifacts have hashes and an exact source commit."""
import hashlib
import json
import re
import sys
from pathlib import Path

HEX = re.compile(r"[0-9a-f]{64}")
SHA = re.compile(r"[0-9a-f]{40}")
VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")
REPO = "https://github.com/arefi2027/arefi-itpraxis/releases/download"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def source_commit(files):
    commit = (files / "SOURCE_COMMIT").read_text(encoding="utf-8").strip()
    require(SHA.fullmatch(commit), "SOURCE_COMMIT must contain the full source commit SHA")
    return commit


def verify(files, source_manifest):
    source_commit(files)
    manifest = json.loads((files / "version.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    require(isinstance(version, str) and VERSION.fullmatch(version), "Invalid release version")
    source = json.loads(source_manifest.read_text(encoding="utf-8"))
    require(source["version"] == version, "Release version does not match the recorded source commit")
    expected = {
        "windows": f"ArefiITPraxis-Setup-{version}.exe",
        "mac": f"ArefiITPraxis-{version}-macOS.zip",
        "linux-deb": f"arefi-itpraxis_{version}_amd64.deb",
        "linux-deb-arm64": f"arefi-itpraxis_{version}_arm64.deb",
        "linux-tar": f"arefi-itpraxis-{version}-linux-amd64.tar.gz",
    }
    downloads = manifest["downloads"]
    require(isinstance(downloads, dict) and set(downloads) == set(expected), "Unexpected/missing platform")
    for platform, name in expected.items():
        entry = downloads[platform]
        require(entry["url"] == f"{REPO}/v{version}/{name}", f"Wrong URL/version: {platform}")
        require(isinstance(entry["sha256"], str) and HEX.fullmatch(entry["sha256"]), f"Invalid hash: {name}")
        p = files / name
        require(p.is_file() and type(entry["size"]) is int and entry["size"] > 0
                and p.stat().st_size == entry["size"], f"Missing file or incorrect size: {name}")
        require(sha256(p) == entry["sha256"], f"Incorrect hash: {name}")
    web = f"ArefiITPraxis-{version}-WebApp.zip"
    webhash = (files / "WEBAPP.sha256").read_text(encoding="utf-8").strip()
    require(HEX.fullmatch(webhash), "WEBAPP.sha256 must contain exactly one SHA-256 digest")
    require((files / web).is_file() and (files / web).stat().st_size > 0
            and sha256(files / web) == webhash, f"Incorrect or missing WebApp archive: {web}")
    artifacts = {p.name for p in files.iterdir() if p.name.endswith((".exe", ".zip", ".deb", ".tar.gz"))}
    require(artifacts == set(expected.values()) | {web}, "Unexpected or stale distributable artifact")
    for name in ("NOTES.md", "version.json.sig"):
        require((files / name).is_file() and (files / name).stat().st_size > 0, f"Missing {name}")
    # Signature presence is not cryptographic verification. That requires the trusted public key.
    print(f"Version {version}: source version and six asset hashes checked")
    return version


if __name__ == "__main__":
    try:
        if len(sys.argv) == 3 and sys.argv[1] == "--source":
            print(source_commit(Path(sys.argv[2])))
        elif len(sys.argv) == 3:
            verify(Path(sys.argv[1]), Path(sys.argv[2]))
        else:
            raise ValueError("Usage: verify-release.py FILES SOURCE_VERSION_JSON | --source FILES")
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Release validation failed: {error}", file=sys.stderr)
        sys.exit(1)
