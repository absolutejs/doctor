import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renown } from "../src/installedCommands.js";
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

import { installedCommands } from "../src/installedCommands.js";
import { symlinkSync } from "node:fs";
test("installed commands reject empty or escaped targets and missing companion files", () => {
  const root = mkdtempSync(join(tmpdir(), "doctor-commands-"));
  try {
    for (const [name, version] of [
      ["bvm", "0.1.7"],
      ["angular-check", "0.1.3"],
      ["vue-check", "0.4.1"],
      ["doctor", "0.135.0"],
    ] as const) {
      const directory = join(root, name);
      mkdirSync(directory);
      const run = (bin: string) =>
        installedCommands({
          directory,
          info: {
            name: "@absolutejs/" + name,
            version,
            contract: 2,
            state: "ready",
          },
          metadata: { bin },
        });
      writeFileSync(join(root, "outside"), "throw Error()");
      symlinkSync(join(root, "outside"), join(directory, "escape"));
      writeFileSync(join(directory, "empty"), "");
      for (const path of ["missing", "empty", "escape", "../outside"])
        expect(run(path)[0]?.status).toBe("fail");
      writeFileSync(join(directory, "cli"), "throw Error()");
      const checks = run("cli");
      expect(checks[0]?.status).toBe(name === "bvm" ? "ok" : "fail");
      if (name === "bvm") expect(checks[1]?.status).toBe("warn");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
