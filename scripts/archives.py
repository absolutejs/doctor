"""Copy only verified package metadata into a disposable Doctor consumer."""
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import tarfile
import time
from urllib.request import urlopen
from urllib.error import URLError

REGISTRY = "https://registry.npmjs.org/"
LIMIT = 96 * 1024 * 1024


def download(path):
    for retry in range(4):
        try:
            with urlopen(REGISTRY + path, timeout=45) as response:
                if not response.geturl().startswith(REGISTRY):
                    raise ValueError("unexpected registry redirect")
                data = response.read(LIMIT + 1)
                if len(data) > LIMIT:
                    raise ValueError("archive too large")
                return data
        except (URLError, OSError):
            if retry == 3:
                raise
            time.sleep(2**retry)


def unpack(root, name, version, pinned):
    if not re.fullmatch(r"@absolutejs/[a-z0-9][a-z0-9._-]*", name):
        raise ValueError(name)
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?", version):
        raise ValueError(version)
    if not pinned:
        doc = json.loads(download(name.replace("/", "%2f") + "/" + version))
        if (doc["name"], doc["version"]) != (name, version):
            raise ValueError("registry identity mismatch")
        pinned = doc["dist"]["integrity"]
    archive = download(f"{name}/-/{name.split('/')[1]}-{version}.tgz")
    digest = "sha512-" + base64.b64encode(hashlib.sha512(archive).digest()).decode()
    if digest != pinned:
        raise ValueError("archive integrity mismatch")
    files = {}
    size = 0
    # Never unpack paths from tar or execute lifecycle scripts. Keep only
    # JSON data and the presence of the exported provider/module files.
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
        for member in tar:
            size += member.size
            if size > LIMIT * 6 or len(files) > 50000:
                raise ValueError("oversized contents")
            if not member.isfile():
                continue
            if member.name in files:
                previous = files[member.name]
                if (previous.size != member.size or member.size > 4194304 or
                        tar.extractfile(previous).read() != tar.extractfile(member).read()):
                    raise ValueError("conflicting archive entry")
                continue
            files[member.name] = member

        def read(path):
            member = files[path]
            if member.size > 4194304:
                raise ValueError("metadata too large")
            return tar.extractfile(member).read()

        pkg = json.loads(read("package/package.json"))
        if (pkg["name"], pkg["version"]) != (name, version):
            raise ValueError("package identity mismatch")
        directory = root / "node_modules" / name
        directory.mkdir(parents=True)
        # Keep only file presence, never executable content, for installed CLI probes.
        targets = {
            "@absolutejs/renown": ["dist/cli.mjs"],
            "@absolutejs/doctor": ["dist/cli.js", "dist/index.js", "dist/workers.js", "dist/source.js"],
            "@absolutejs/angular-check": ["src/cli.ts", "src/cache.ts", "src/worker.mjs"],
            "@absolutejs/vue-check": ["src/cli.ts", "src/cache.ts", "src/serialize.ts", "src/codegen.ts", "src/generate.ts", "src/native.ts"],
            "@absolutejs/bvm": ["bin/bvm.js"],
        }
        for target in targets.get(name, []):
            member = files.get("package/" + target)
            if member and member.size:
                dest = directory / target
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(b" ")
        exports = pkg.get("exports", {})
        for key in ("./manifest.json", "./manifest", "./diagnostics"):
            target = exports.get(key) if isinstance(exports, dict) else None
            if isinstance(target, dict):
                target = target.get("bun") or target.get("import") or target.get("default")
            if not isinstance(target, str) or not target.startswith("./"):
                continue
            if any(part in ("", ".", "..") or "\\" in part for part in target[2:].split("/")):
                raise ValueError("unsafe export")
            path = "package/" + target[2:]
            if path not in files:
                continue
            dest = directory / target[2:]
            dest.parent.mkdir(parents=True, exist_ok=True)
            if key == "./manifest.json":
                dest.write_bytes(read(path))
            else:
                dest.touch()
        (directory / "package.json").write_text(json.dumps(pkg))
    return digest


def main(root, pins):
    packages = json.loads(pins.read_text())
    failures = []
    for i, (name, spec) in enumerate(sorted(packages.items()), 1):
        try:
            spec["integrity"] = unpack(root, name, spec["version"], spec.get("integrity"))
            print(i, name, flush=True)
        except Exception as error:
            failures.append((name, str(error)))
    if failures:
        raise SystemExit(failures)
    (root / "pins.json").write_text(json.dumps(packages))
    deps = {name: spec["version"] for name, spec in packages.items()}
    (root / "package.json").write_text(json.dumps({"private": True, "dependencies": deps}))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
