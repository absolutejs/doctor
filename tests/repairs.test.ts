import { test, expect, beforeEach, afterEach } from "bun:test";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
  linkSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseDoctorArgs, repairLocal } from "../src/index.js";
let root: string, file: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "repairs-"));
  file = join(root, ".env.example");
});
afterEach(() => rmSync(root, { force: true, recursive: true }));
const dir = { kind: "mkdir", path: "src/site/pages" } as const;
const env = { kind: "env-example", key: "TOKEN" } as const;
const noop = async () => {};
test("preview and idempotent apply preserve existing keys, contents and line endings", async () => {
  writeFileSync(file, "export EXISTING=private\r\n# keep");
  const ops = [dir, env, env, { ...env, key: "EXISTING" }];
  const preview = await repairLocal(root, ops, true, noop);
  expect(preview).toHaveLength(2);
  expect(JSON.stringify(preview)).not.toContain("private");
  expect(existsSync(join(root, "src"))).toBe(false);
  expect(readFileSync(file, "utf8")).toBe("export EXISTING=private\r\n# keep");
  expect(
    (await repairLocal(root, ops, false, noop)).every(
      (r) => r.status === "applied",
    ),
  ).toBe(true);
  expect(readFileSync(file, "utf8")).toBe(
    "export EXISTING=private\r\n# keep\r\nTOKEN=\r\n",
  );
  expect(await repairLocal(root, ops, false, noop)).toEqual([]);
});
test("no traversal, hidden paths, links, control characters or file collisions", async () => {
  mkdirSync(join(root, "safe"));
  symlinkSync(join(root, "safe"), join(root, "linked"), "junction");
  writeFileSync(join(root, "conflict"), "keep");
  linkSync(join(root, "conflict"), file);
  const paths = [
    "../escaped",
    "/tmp/escaped",
    "C:\\outside",
    "node_modules/foo",
    ".git/hooks",
    "linked/child",
    "conflict/sub",
    "nested/../escape",
  ];
  const result = await repairLocal(
    root,
    [
      ...paths.map((path) => ({ ...dir, path })),
      env,
      { ...env, key: "KEY\nOTHER" },
    ],
    false,
    noop,
  );
  expect(result.every((r) => r.status === "skipped")).toBe(true);
  expect(existsSync(join(root, "safe/child"))).toBe(false);
  expect(readFileSync(file, "utf8")).toBe("keep");
});
test("rollback restores exact changes and preserves unrelated edits", async () => {
  writeFileSync(file, "A=one");
  await expect(
    repairLocal(root, [env, dir], false, async () => {
      throw Error();
    }),
  ).rejects.toThrow("reverted");
  expect(readFileSync(file, "utf8")).toBe("A=one");
  expect(existsSync(join(root, "src"))).toBe(false);
  await expect(
    repairLocal(root, [env], false, async () => {
      writeFileSync(file, "new");
    }),
  ).rejects.toThrow("incomplete");
  expect(readFileSync(file, "utf8")).toBe("new");
});
test("permissions are explicit", () => {
  for (const args of [
    ["--install"],
    ["--dry-run"],
    ["--fix", "--metadata-only"],
    ["--fix", "--list"],
    ["--fix", "--build", "--compute"],
    ["--fix", "--install", "--queue"],
  ])
    expect(() => parseDoctorArgs(args, "framework")).toThrow();
  expect(() => parseDoctorArgs(["--fix", "--install"])).toThrow();
  expect(
    parseDoctorArgs(["--fix", "--install", "--dry-run"], "framework"),
  ).toMatchObject({ install: true, dryRun: true, fix: true });
});

test("a config edit rolls back with the rest of the transaction, preserving newer changes", async () => {
  const { transaction } = await import("../src/repairs.js");
  const target = "tsconfig.json",
    path = join(root, target),
    before = "{}",
    after = '{"compilerOptions":{}}';
  writeFileSync(path, before);
  const edits = [{ target, action: "Add aliases", before, after }];
  await expect(
    transaction(
      root,
      [dir, env],
      false,
      async () => {
        throw Error();
      },
      edits,
    ),
  ).rejects.toThrow("reverted");
  expect(readFileSync(path, "utf8")).toBe(before);
  expect(existsSync(file)).toBe(false);
  expect(existsSync(join(root, "src"))).toBe(false);
  await expect(
    transaction(
      root,
      [],
      false,
      async () => {
        writeFileSync(path, "new");
      },
      edits,
    ),
  ).rejects.toThrow("incomplete");
  expect(readFileSync(path, "utf8")).toBe("new");
  await expect(transaction(root, [], false, noop, edits)).rejects.toThrow(
    "reverted",
  );
  expect(readFileSync(path, "utf8")).toBe("new");
});
