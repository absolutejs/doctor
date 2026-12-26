import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderReviews, tracker } from "../scripts/reviews";
import packages from "../docs/coverage.json";

test("the committed review queue covers each census package once", () => {
  const body = renderReviews(packages);
  expect(body).toBe(readFileSync(tracker, "utf8"));
  const names = [...body.matchAll(/^\| ([a-z0-9][a-z0-9._-]*) \|/gm)].map(
    (m) => m[1],
  );
  expect(names.sort()).toEqual(
    packages.map((p) => p.name.split("/")[1]).sort(),
  );
});

test("signals alone never close reviews and decisions reopen on pin changes", () => {
  const row = {
    name: "@absolutejs/voice",
    version: "0.16.0",
    provider: null,
    source: ["voice()"],
  };
  const group = {
    packages: ["voice@0.16.0"],
    guide: "voice-review.md",
    test: "recording-consumer.mjs",
  };
  expect(renderReviews([row], [])).toContain("[Partial](#partial) — 1");
  expect(renderReviews([{ ...row, source: [], provider: 1 }], [])).toContain(
    "[Partial](#partial) — 1",
  );
  expect(renderReviews([row], [group])).toContain("[Reviewed](#reviewed) — 1");
  expect(renderReviews([{ ...row, version: "0.17.0" }], [group])).toContain(
    "Recheck after 0.16.0",
  );
  expect(renderReviews([{ ...row, source: [] }], [group])).toContain(
    "Reconcile changed checks",
  );
  expect(() => renderReviews([row], [group, group])).toThrow("duplicate");
  expect(() => renderReviews([], [group])).toThrow("Unknown review");
});

import { completeness, renderCompleteness } from "../scripts/completeness";
import inventory from "../docs/integration-exports.json";
import audits from "../docs/completeness.json";
import { integrationApis } from "../src/integrations.js";

test("diagnostic depth is independent of baseline decisions and covers every census row once", () => {
  const body = renderCompleteness(packages);
  expect(body).toBe(readFileSync(completeness, "utf8"));
  expect(
    [...body.matchAll(/^\| ([a-z0-9][a-z0-9._-]*) \|/gm)]
      .map((m) => m[1])
      .sort(),
  ).toEqual(packages.map((p) => p.name.slice(12)).sort());
  expect(body).toContain("In progress");
  expect(() => renderCompleteness(packages, [...audits, audits[0]!])).toThrow(
    "Invalid completeness",
  );
});
test("depth reopens for changed pins and missing source checks", () => {
  const pkg = packages.find((p) => p.name === "@absolutejs/hcss")!;
  const audit = audits.find((a) => a.pin.startsWith("hcss@"))!;
  const render = (row: typeof pkg) => renderCompleteness([row], [audit]);
  expect(render(pkg)).toContain("[Signed off](#signed-off) — 1");
  expect(render({ ...pkg, version: "1.0.0" })).toContain("Reopen for 1.0.0");
  expect(render({ ...pkg, source: [] })).toContain("Restore missing source");
  expect(() =>
    renderCompleteness([pkg], [{ ...audit, compatibility: "" }]),
  ).toThrow("Incomplete sign-off");
});
test("each registered integration has a corresponding public callable export at the recorded pin", () => {
  const indexed = new Map(inventory.map((row) => [row.pkg, row]));
  expect(indexed.size).toBe(inventory.length);
  for (const row of packages) {
    const item = indexed.get(row.name.slice(12));
    if (item && item.version !== row.version) continue;
    for (const [path, names] of integrationApis(row.name)) {
      const apis = item?.apis as Record<string, string[]> | undefined;
      for (const name of names)
        expect(apis?.["." + path.slice(row.name.length)]).toContain(name);
    }
  }
});

test("the completeness queue links each audited package to its diagnostic function", () => {
  const pkg = packages.find((p) => p.name === "@absolutejs/hcss")!;
  const audit = audits.find((a) => a.pin.startsWith("hcss@"))!;
  expect(renderCompleteness([pkg], [audit])).toMatch(
    /\[hcss\]\(\.\.\/src\/businessClients\.ts#L\d+\)/,
  );
  expect(() =>
    renderCompleteness([pkg], [{ ...audit, functionName: "missingHandler" }]),
  ).toThrow("Missing diagnostic function");
});
