import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renown } from "../src/renown.js";
import { renderCompleteness } from "../scripts/completeness.js";
import audits from "../docs/completeness.json";
import coverage from "../docs/coverage.json";

test("Renown requires an installed command inside the package and never runs it", () => {
  const root = mkdtempSync(join(tmpdir(), "doctor-renown-")),
    dir = join(root, "pkg");
  try {
    mkdirSync(dir);
    const bin = { renown: "cli.mjs" };
    expect(renown(dir, bin)).toBe(false);
    writeFileSync(join(dir, "cli.mjs"), "");
    expect(renown(dir, bin)).toBe(false);
    writeFileSync(join(dir, "cli.mjs"), 'throw Error("NEVER_EXECUTE")');
    expect(renown(dir, bin)).toBe(true);
    expect(renown(dir, {})).toBe(false);
    expect(renown(dir, { renown: "../pkg/cli.mjs" })).toBe(false);
    expect(renown(dir, { renown: "." })).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("a missing Renown CLI probe reopens the audit", () => {
  const row = coverage.find((r) => r.name === "@absolutejs/renown")!;
  const audit = audits.find((r) => r.pin.startsWith("renown@"))!;
  expect(renderCompleteness([row], [audit])).toContain(
    "[Signed off](#signed-off) — 1",
  );
  expect(
    renderCompleteness([{ ...row, command: undefined }], [audit]),
  ).toContain("Review the installed CLI");
});
