import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { providerReport, providerTable } from "../scripts/providerReleases";
import releases from "../docs/provider-releases.json";
import audits from "../docs/completeness.json";
import fixtures from "./provider-cases.json";

test("the provider release index covers the signed-off inventory", () => {
  expect(Object.keys(releases).sort()).toEqual(
    audits.map(({ pin }) => pin.slice(0, pin.indexOf("@"))).sort(),
  );
  expect(providerReport).toBe(readFileSync(providerTable, "utf8"));
});

test("each migrated source provider exercises a rejected input", () => {
  for (const [name, { code, statuses }] of Object.entries(fixtures)) {
    expect(code).toContain("@absolutejs/" + name);
    expect(statuses).toContain("fail");
  }
});
