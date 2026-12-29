"""Stage verified declarations for integrationExports.mjs without installing packages."""
import base64
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import tarfile
import tempfile

import archives


def extract(row, destination=None):
    name, version = row["name"], row["version"]
    if not re.fullmatch(r"@absolutejs/[a-z0-9][a-z0-9._-]*", name):
        raise ValueError(name)
    if not re.fullmatch(r"[A-Za-z0-9.+-]+", version):
        raise ValueError(version)
    short = name.split("/")[1]
    directory = (destination or root) / short
    data = archives.download(f"{name}/-/{short}-{version}.tgz")
    digest = base64.b64encode(hashlib.sha512(data).digest()).decode()
    if row["integrity"] != "sha512-" + digest:
        raise ValueError(name)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        for entry in archive:
            if not entry.isfile() or not entry.name.endswith((".ts", ".mts", "package.json")):
                continue
            if not re.fullmatch(r"package/[\w./-]+", entry.name) or ".." in entry.name:
                raise ValueError(entry.name)
            path = directory / entry.name.removeprefix("package/")
            if entry.size > 3_000_000 or not path.is_relative_to(directory):
                raise ValueError(entry.name)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(archive.extractfile(entry).read())


if __name__ == "__main__":
    groups = json.loads(Path("docs/reviews.json").read_text())
    names = {
        "@absolutejs/" + pin.split("@")[0]
        for group in groups if group.get("test") == "integrations-consumer.mjs"
        for pin in group["packages"]
    }
    if sys.argv[1:] == ["--remaining"]:
        names = {r["name"] for r in json.loads(Path("docs/coverage.json").read_text())} - names
    if sys.argv[1:] == ["--provider-inventory"]:
        reviews = json.loads(Path("docs/completeness.json").read_text())
        releases = json.loads(Path("docs/provider-releases.json").read_text())
        names = {"@absolutejs/" + r["pin"].split("@")[0] for r in reviews
                 if r["guide"] == "census-providers.md"}
        rows = [{"name": name, **releases[name.split("/")[1]]} for name in sorted(names)]
    elif sys.argv[1:] in ([], ["--remaining"]):
        rows = [r for r in json.loads(Path("docs/coverage.json").read_text()) if r["name"] in names]
    else:
        raise ValueError("Expected --remaining, --provider-inventory or no arguments")
    if len(rows) != len(names):
        raise ValueError("Missing census entry")
    root = Path(tempfile.mkdtemp(prefix="doctor-integrations-", dir="/tmp"))
    (root / "pins.json").write_text(json.dumps(rows))
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        list(pool.map(extract, rows))
    if sys.argv[1:] == ["--provider-inventory"]:
        # Resolve returned interfaces only inside verified declaration trees.
        peers = {"chat-slack": "chat", "commerce-resend": "commerce",
                 "commerce-square": "commerce",
                 "dispatch-apns": "dispatch",
                 "dispatch-aws-end-user-messaging": "dispatch",
                 "dispatch-fcm": "dispatch",
                 "dispatch-infobip": "dispatch",
                 "dispatch-postmark": "dispatch",
                 "dispatch-resend": ("dispatch", "execution"),
                 "dispatch-sinch": "dispatch",
                 "dispatch-smsboosting": "dispatch",
                 "dispatch-telnyx": "dispatch",
                 "dispatch-twilio": "dispatch",
                 "dispatch-vonage": "dispatch",
                 "dispatch-whatsapp-cloud": "dispatch",
                 "engagement-apollo": "engagement",
                 "errors-postgres": "errors",
                 "meeting-discord": "meeting",
                 "meeting-recall": "meeting",
                 "queue-postgres": "queue",
                 "queue-redis": "queue",
                 "rag-pinecone": "rag",
                 "rag-postgres": "rag",
                 "rag-sqlite": "rag",
                 "dataset-github": "discover", "dataset-gleif": "discover",
                 "dataset-sec-edgar": "discover",
                 "devices-capacitor": "devices", "devices-expo": "devices"}
        for adapter, dependencies in peers.items():
            for peer in (dependencies,) if isinstance(dependencies, str) else dependencies:
                extract({"name": "@absolutejs/" + peer, **releases[peer]},
                        root / adapter / "node_modules" / "@absolutejs")
    print(root)
