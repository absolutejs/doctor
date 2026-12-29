// Run after building Doctor. These consumers execute the published runtime.
// Use only a reviewed archive whose bytes match the release index.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import audits from "../docs/completeness.json" with { type: "json" };
import releases from "../docs/provider-releases.json" with { type: "json" };

import fixes from "../docs/runtime-fixes.json" with { type: "json" };

const requested = process.argv.slice(2);
const runtimeOnly = requested[0] === "--runtime-fixes";
if (runtimeOnly) requested.shift();
const reviewed = audits
  .filter((a) => a.deepGuide)
  .map((a) => a.pin.split("@")[0])
  .filter((name) => !runtimeOnly || Object.hasOwn(fixes, name))
  .sort();
for (const name of requested)
  assert(reviewed.includes(name), "No matching audited release for " + name);
const root = mkdtempSync(join(tmpdir(), "doctor-deep-"));
try {
  for (const name of reviewed) {
    if (requested.length && !requested.includes(name)) continue;
    assert(/^[a-z0-9-]+$/.test(name));
    const release = (runtimeOnly ? fixes : releases)[name];
    const versions = runtimeOnly
      ? [...(release.previous ?? []), release]
      : [release];
    for (const { version, integrity } of versions) {
      console.log("Checking @absolutejs/" + name + "@" + version);
      const file = name + "-" + version + ".tgz";
      const bytes = process.env.PROVIDER_PACKS
        ? readFileSync(join(process.env.PROVIDER_PACKS, file))
        : execFileSync(
            "curl",
            [
              "-fsS",
              "--retry",
              "3",
              "--max-time",
              "120",
              "https://registry.npmjs.org/@absolutejs/" + name + "/-/" + file,
            ],
            { maxBuffer: 96 * 1024 * 1024 },
          );
      assert.equal(
        "sha512-" + createHash("sha512").update(bytes).digest("base64"),
        integrity,
        name,
      );
      const archive = join(root, file);
      writeFileSync(archive, bytes);
      const env = {
        ...process.env,
        PROVIDER_PACKS: root,
        [name.toUpperCase().replaceAll("-", "_") + "_SPEC"]: "file:" + archive,
      };
      for (const args of [
        ...(runtimeOnly
          ? []
          : [["tests/provider-releases-consumer.mjs", name]]),
        ["tests/" + name + "-consumer.mjs"],
      ])
        execFileSync(process.execPath, args, { env, stdio: "inherit" });
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
