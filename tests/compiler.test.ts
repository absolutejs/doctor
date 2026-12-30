import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  compilerCommand,
  formatCompiler,
  readCompiler,
} from "../src/compiler.js";

const stats = { byName: 1, tested: 0, free: 2 };
const header = (causes: number) =>
  JSON.stringify({
    accesses: stats,
    dependencyAccesses: stats,
    calls: { unknown: 4 },
    causes,
  });
const finding = (rank: number, extra = {}) =>
  JSON.stringify({
    rank,
    level: "warn",
    runs: "in-loop",
    file: "src/page.ts",
    line: 7,
    column: 12,
    inDependency: false,
    source: "PRIVATE_SOURCE",
    message: "PRIVATE_DIAGNOSTIC",
    why: "changed-shape",
    reason: "unknown-object",
    ...extra,
  });
async function* chunks(data: string, width = 19) {
  const bytes = Buffer.from(data);
  for (let i = 0; i < bytes.length; i += width)
    yield bytes.subarray(i, i + width);
}
test("compiler ranks first-party warnings and drops source, diagnostics and external paths", async () => {
  const raw = [
    "src/page.ts(9,1): warning TS100058: PRIVATE_WARNING",
    header(4),
    finding(1, { inDependency: true }),
    finding(2, { level: "note", runs: "once" }),
    finding(3),
    finding(4, {
      file: "C:\\Users\\PRIVATE_USER\\test.ts",
      why: "PRIVATE_TOPIC",
    }),
  ].join("\r\n");
  const report = await readCompiler(chunks(raw, 3));
  expect(report).toMatchObject({
    warnings: 2,
    dependencies: 1,
    loopWarnings: 2,
    diagnostics: 1,
    dynamicCalls: 4,
  });
  expect(report.top.map((f) => f.rank)).toEqual([3, 4, 2]);
  expect(report.top[0]?.file).toBe("src/page.ts");
  expect(report.top[2]?.warning).toBe(false);
  expect(JSON.stringify(report)).not.toContain("PRIVATE");
});
test("compiler rejects partial, reordered, malformed or oversized input", async () => {
  for (const bad of [
    "",
    header(1),
    header(2) + "\n" + finding(2),
    header(0) + "\n" + header(0),
    header(1) + "\n" + finding(1, { line: 0 }),
    header(0) + "\n{",
    header(0) + "\ntruncated",
    "x".repeat(1048577),
  ]) {
    await expect(readCompiler(chunks(bad, 65536))).rejects.toThrow();
  }
});
test("compiler limits findings even with thousands of records", async () => {
  async function* many() {
    yield Buffer.from(header(5000) + "\n");
    for (let i = 1; i <= 5000; i++)
      yield Buffer.from(
        finding(i, { level: i === 5000 ? "warn" : "note" }) + "\n",
      );
  }
  const r = await readCompiler(many());
  expect(r.top).toHaveLength(10);
  expect(r.top[0]?.rank).toBe(5000);
  expect(r.warnings).toBe(1);
});
test("saved evidence compares counts without running a project command", async () => {
  const dir = mkdtempSync(join(tmpdir(), "compiler-"));
  try {
    const path = join(dir, "current"),
      base = join(dir, "old");
    writeFileSync(path, header(1) + "\n" + finding(1));
    writeFileSync(base, header(0));
    const args = ["--compiler", "--evidence", path, "--baseline", base];
    const r = await compilerCommand(args);
    expect(r.delta).toEqual({ warnings: 1, dynamicCalls: 0 });
    expect(r.exitCode).toBe(0);
    expect(formatCompiler(r)).toContain("src/page.ts:7:12");
    writeFileSync(path, "test.ts(2,2): error TS2322: PRIVATE\n" + header(0));
    expect((await compilerCommand(args)).exitCode).toBe(1);
    for (const extra of [
      ["--entry", "other"],
      ["--build"],
      ["--fix"],
      ["--evidence", path],
    ])
      await expect(compilerCommand([...args, ...extra])).rejects.toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test.skipIf(!Bun.version.startsWith("1.5."))(
  "live check bypasses scripts and never executes the entry",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "compiler-"));
    try {
      const run = (...args: string[]) =>
        Bun.spawnSync(
          [
            process.execPath,
            join(import.meta.dir, "../src/cli.ts"),
            "--json",
            ...args,
          ],
          { cwd: dir, timeout: 20000 },
        );
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({ scripts: { check: "echo ran > script-ran" } }),
      );
      writeFileSync(join(dir, "app.ts"), 'await Bun.write("entry-ran","ran");');
      const args = ["--compiler", "--entry", "app.ts"];
      const result = run(...args);
      expect(result.exitCode).toBe(0);
      expect(JSON.parse(result.stdout.toString()).kind).toBe("bun-compiler");
      expect(existsSync(join(dir, "script-ran"))).toBe(false);
      expect(existsSync(join(dir, "entry-ran"))).toBe(false);
      writeFileSync(
        join(dir, "app.ts"),
        'const x: number = "PRIVATE"; console.log(x);',
      );
      const bad = run(...args);
      expect(bad.exitCode).toBe(1);
      expect(bad.stdout.toString()).not.toContain("PRIVATE");
      expect(run().exitCode).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  30000,
);
