import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { lte, valid } from "semver";
import fixes from "../docs/runtime-fixes.json";
import releases from "../docs/provider-releases.json";
import audits from "../docs/completeness.json";

test("runtime fixes have their own publication evidence and installed consumer", () => {
  expect(Object.keys(fixes).length).toBeGreaterThan(0);
  for (const [name, release] of Object.entries(fixes)) {
    const current = releases[name as keyof typeof fixes];
    const audit = audits.find((a) => a.pin.startsWith(name + "@"));
    expect(audit?.deepGuide).toBeTruthy();
    expect(release.repository).toBe(current.repository);
    expect(valid(release.version)).toBe(release.version);
    expect(lte(release.version, current.version)).toBe(true);
    expect(release.integrity).toMatch(/^sha512-[a-zA-Z0-9+/]{86}==$/);
    expect(release.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(release.run).toBeGreaterThan(0);
    expect(release.localMatch).toBe(true);
    expect(release.provenance).toBe(true);
    if (release.version === current.version)
      expect(release.integrity).toBe(current.integrity);
    else expect(release.run).not.toBe(current.run);
    expect(
      readFileSync(
        new URL("./" + name + "-consumer.mjs", import.meta.url),
        "utf8",
      ),
    ).toContain(name.toUpperCase().replaceAll("-", "_") + "_SPEC");
  }
});
