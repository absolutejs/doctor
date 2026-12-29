import providerInventory from "../docs/provider-inventory.json";
import census from "../docs/census-exports.json";
import coverage from "../docs/coverage.json";
import { renderCompleteness } from "../scripts/completeness";
import installations from "./provider-installations.json";

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  censusGuide,
  censusTable,
  providerReport,
  providerTable,
} from "../scripts/providerReleases";
import releases from "../docs/provider-releases.json";
import audits from "../docs/completeness.json";
import fixtures from "./provider-cases.json";

test("the provider release index covers the package inventory", () => {
  expect(Object.keys(releases).sort()).toEqual(
    coverage.map((row) => row.name.slice(12)).sort(),
  );
  expect(Object.keys(releases).sort()).toEqual(
    audits.map(({ pin }) => pin.slice(0, pin.indexOf("@"))).sort(),
  );
  expect(readFileSync(censusGuide, "utf8").endsWith(censusTable)).toBe(true);
  expect(providerReport).toBe(readFileSync(providerTable, "utf8"));
});

test("each migrated source provider exercises a rejected input", () => {
  for (const [name, { code, statuses }] of Object.entries(fixtures)) {
    expect(code).toContain("@absolutejs/" + name);
    expect(statuses).toContain("fail");
  }
});

test("each census contract maps to an exported call or installed provider", () => {
  for (const audit of audits) {
    if (audit.guide !== "census-providers.md") continue;
    const name = audit.pin.split("@")[0]!;
    const item = census.find((row) => row.pkg === name)!;
    const api = item.apis as Record<string, string[]>;
    const version = releases[name as keyof typeof releases];
    expect(audit.releaseIntegrity).toBe(version.integrity);
    for (const target of audit.imports) {
      const [path, fn] = target.split("#");
      expect(path!.split("/")[0]).toBe(name);
      if (!api["." + path!.slice(name.length)]?.includes(fn!)) {
        const current = providerInventory.find((entry) => entry.pkg === name)!;
        expect(audit.deepGuide).toBeTruthy();
        expect(current.version).toBe(version.version);
        expect(current.additionalImports).toContain(target);
      }
    }
    if (audit.exercise !== "provider-releases-consumer.mjs") continue;
    if (Object.hasOwn(installations, name)) {
      expect(audit.command).toBe(name);
      expect(audit.imports).toEqual([]);
      continue;
    }
    const fixture: { statuses: string[]; more?: { statuses: string[] }[] } =
      fixtures[name as keyof typeof fixtures];
    for (const { statuses } of [fixture, ...(fixture.more ?? [])]) {
      expect(statuses.length).toBeLessThan(48);
      expect(statuses).toContain("ok");
      expect(statuses).toContain("fail");
      expect(statuses).toContain("skip");
    }
  }
});

test("release integrity, baseline evidence and recorded calls can reopen a census review", () => {
  const row = coverage.find((r) => r.name === "@absolutejs/doctor")!;
  const audit = audits.find((a) => a.pin.startsWith("doctor@"))!;
  expect(renderCompleteness([row], [audit])).toContain(
    "[Offline contracts verified](#offline-contracts-verified) — 1",
  );
  for (const changed of [
    { ...audit, releaseIntegrity: "changed" },
    { ...audit, imports: ["doctor#removed"] },
  ]) {
    expect(renderCompleteness([row], [changed])).toContain(
      "[In progress](#in-progress) — 1",
    );
  }
  expect(
    renderCompleteness([{ ...row, integrity: "changed" }], [audit]),
  ).toContain("[In progress](#in-progress) — 1");
});

test("release inventory follows the reviewed package pins and return types", () => {
  const records = audits.filter((a) => a.guide === "census-providers.md");
  expect(providerInventory.map((row) => row.pkg)).toEqual(
    records.map((a) => a.pin.split("@")[0]!),
  );
  for (const [index, entry] of providerInventory.entries()) {
    const release = releases[entry.pkg as keyof typeof releases];
    expect(entry.version).toBe(release.version);
    for (const target of Object.keys(entry.methods))
      expect(records[index]!.imports).toContain(target);
  }
});

test("a shipped provider needs separate deep evidence and matching methods", () => {
  const row = coverage.find((r) => r.name === "@absolutejs/autoscaler")!;
  const audit = audits.find((a) => a.pin.startsWith("autoscaler@"))!;
  expect(renderCompleteness([row], [audit])).toContain(
    "[Deep audit completed](autoscaler-review.md)",
  );
  expect(renderCompleteness([row], [{ ...audit, methods: [] }])).toContain(
    "Recheck evidence",
  );
  const { deepGuide, ...contract } = audit;
  expect(deepGuide).toBe("autoscaler-review.md");
  expect(renderCompleteness([row], [{ ...contract, methods: [] }])).toContain(
    "Contract verified",
  );
  expect(
    renderCompleteness(coverage, audits).match(/^\| \*\*\d+\*\* \|/gm),
  ).toHaveLength(102);
});

test("deep audits require production probes and match methods to their own factories", () => {
  const row = coverage.find((r) => r.name === "@absolutejs/beacon")!;
  const audit = audits.find((a) => a.pin.startsWith("beacon@"))!;
  const batches = fixtures.beacon.more;
  const entry = providerInventory.find((r) => r.pkg === "beacon")!;
  const outbox = entry.methods["beacon/outbox#createOutbox"]!;
  const saved = [...outbox];
  const production = batches.map((b) => b.production);
  try {
    // flush also exists on Beacon clients. That must not satisfy the outbox.
    outbox.splice(outbox.indexOf("flush"), 1);
    expect(() => renderCompleteness([row], [audit])).toThrow(
      "beacon/outbox#createOutbox.flush",
    );
    outbox.splice(0, outbox.length, ...saved);
    for (const b of batches) b.production = false;
    expect(() => renderCompleteness([row], [audit])).toThrow(
      "Missing production",
    );
  } finally {
    outbox.splice(0, outbox.length, ...saved);
    batches.forEach((batch, i) => {
      batch.production = production[i]!;
    });
  }
});

test("every detailed audit in the queue still matches its published evidence", () => {
  const report = renderCompleteness(coverage, audits);
  for (const row of audits.filter((entry) => entry.deepGuide)) {
    const name = row.pin.split("@")[0]!;
    const line = report
      .split("\n")
      .find(
        (text) =>
          text.startsWith("| **") && text.includes("| `" + name + "` |"),
      );
    expect(line, name).toContain(
      "[Deep audit completed](" + row.deepGuide + ")",
    );
  }
});

test("awaited Replay factories expose player methods without Promise helpers", () => {
  const replay = providerInventory.find((row) => row.pkg === "replay")!;
  for (const entry of ["replay", "replay/player"]) {
    expect(Reflect.get(replay.methods, entry + "#createReplayPlayer")).toEqual([
      "destroy",
      "pause",
      "play",
    ]);
  }
});
