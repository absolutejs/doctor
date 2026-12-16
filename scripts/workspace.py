"""Compare public package names from tracked Git trees with the audited pins."""
import json
from pathlib import Path
import re
import subprocess
import sys


def git(repo, *args):
    return subprocess.check_output(["git", "-C", repo, *args], stderr=subprocess.DEVNULL)


def scan(root):
    names = {}
    for repo in sorted(root.iterdir()):
        if repo.is_symlink() or not (repo / ".git").is_dir():
            continue
        try:
            git(repo, "rev-parse", "--verify", "HEAD")
        except subprocess.CalledProcessError:
            continue  # Empty repository
        paths = git(repo, "ls-tree", "--name-only", "-rz", "HEAD").split(b"\0")
        for raw in paths:
            if raw.split(b"/")[-1] != b"package.json":
                continue
            path = raw.decode()
            try:
                pkg = json.loads(git(repo, "show", "HEAD:" + path))
            except (ValueError, subprocess.CalledProcessError):
                # Includes tests that deliberately ship malformed package.json.
                continue
            if not isinstance(pkg, dict) or pkg.get("private"):
                continue
            name = pkg.get("name")
            if not isinstance(name, str) or not re.fullmatch(r"@absolutejs/[a-z0-9][a-z0-9._-]*", name):
                continue
            names.setdefault(name, set()).add(str(pkg.get("version", "")))
    return names


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/workspace.py <checkout-directory>")
    pins = json.loads((Path(__file__).resolve().parents[1] / "docs/coverage.json").read_text())
    audited = {p["name"]: p["version"] for p in pins}
    local = scan(Path(sys.argv[1]))
    print(len(local), "local names,", len(audited), "audited")
    for name in sorted(local.keys() - audited.keys()):
        print("Review before adding", name)
    for name in sorted(audited.keys() - local.keys()):
        print("No local checkout", name)
    for name in sorted(audited.keys() & local.keys()):
        if audited[name] not in local[name]:
            print("Check version", name, "audited", audited[name], "local", sorted(local[name]))
    sys.exit(int(local.keys() != audited.keys()))
