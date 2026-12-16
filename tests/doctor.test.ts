import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  mkdirSync,
  readFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import {
  diagnose,
  listPackages,
  DoctorError,
  type PackageInfo,
} from "../src/index.js";

let temp: string, root: string;
const queue = "@absolutejs/queue",
  custom = "@vendor/jobs";
const write = (file: string, content: unknown) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    typeof content === "string" ? content : JSON.stringify(content),
  );
};
const project = (data: object) => write(join(root, "package.json"), data);
const folder = (name: string) => join(temp, "node_modules", name);
const pkg = (name: string, props: object = {}) =>
  write(join(folder(name), "package.json"), {
    name,
    version: "1.0.0",
    ...props,
  });
function install(
  name: string,
  requires: object = {},
  extra: object = {},
  contract = 2,
) {
  pkg(name, {
    absolutejs: { manifestContract: contract },
    exports: { ".": "./boom.js", "./manifest.json": "./manifest.json" },
    ...extra,
  });
  write(
    join(folder(name), "boom.js"),
    "throw Error('entry point must never run')",
  );
  write(join(folder(name), "manifest.json"), {
    contract,
    identity: { name, category: "example", tagline: "Example package" },
    settings: { type: "object" },
    wiring: [],
    requires,
  });
}
function cli(...args: string[]) {
  const result = Bun.spawnSync(
    [process.execPath, join(import.meta.dir, "../src/cli.ts"), ...args],
    { cwd: root, env: { ...process.env, SECRET_KEY: "DO_NOT_LOG_THIS_VALUE" } },
  );
  return {
    code: result.exitCode,
    out: result.stdout.toString(),
    err: result.stderr.toString(),
  };
}
beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), "doctor-tests-"));
  root = join(temp, "apps", "web");
  project({
    dependencies: { [queue]: "*" },
    devDependencies: { [queue]: "*", [custom]: "*" },
    optionalDependencies: { absent: "*" },
  });
  install(queue);
});
afterEach(() => rmSync(temp, { force: true, recursive: true }));

test("hoisted packages, contract 1, duplicate declarations and transitive exclusion", () => {
  install(custom, {}, {}, 1);
  install("transitive");
  expect(listPackages({ root })).toEqual([
    { name: queue, version: "1.0.0", contract: 2, state: "ready" },
    { name: custom, version: "1.0.0", contract: 1, state: "ready" },
  ]);
  expect(diagnose({ root }).exitCode).toBe(0);
});
test("linked workspace with unexported package.json", () => {
  install("workspace");
  project({ dependencies: { workspace: "workspace:*" } });
  const parent = join(root, "node_modules");
  mkdirSync(parent);
  symlinkSync(folder("workspace"), join(parent, "workspace"), "junction");
  expect(listPackages({ root })[0]?.state).toBe("ready");
});
test("package peer ranges take precedence, missing optional peers skip", () => {
  const peers = [{ name: "elysia", range: ">= 1.4.26" }];
  install(
    queue,
    { peers },
    {
      peerDependencies: { elysia: "^2.0.0-rc.0", vue: "^3" },
      peerDependenciesMeta: { vue: { optional: true } },
    },
  );
  expect(diagnose({ root }).exitCode).toBe(1);
  pkg("elysia", { version: "1.4.27" });
  expect(diagnose({ root }).exitCode).toBe(1);
  pkg("elysia", { version: "2.0.0-rc.1" });
  expect(diagnose({ root }).checks.map((c) => c.status)).toEqual([
    "ok",
    "ok",
    "skip",
  ]);
  pkg("vue", { version: "2.0.0" });
  expect(diagnose({ root }).checks.at(-1)?.status).toBe("warn");
});
test("secret values never enter output, conditional keys and services stay unknown", () => {
  install(queue, {
    env: [
      { key: "SECRET_KEY", description: "Secret", secret: true },
      { key: "MISSING_KEY", description: "Unset" },
      { key: "OPTIONAL_KEY", description: "Optional", optional: true },
      { key: "CONDITIONAL", description: "Conditional", when: "auth.enabled" },
    ],
    services: [{ id: "postgres", description: "Store" }],
  });
  const report = diagnose({ root, envKeys: ["SECRET_KEY"] });
  expect(report.checks.map((c) => c.status)).toEqual([
    "ok",
    "ok",
    "warn",
    "skip",
    "skip",
    "skip",
  ]);
  for (const mode of [[], ["--json"]]) {
    const run = cli(...mode);
    expect(run.code).toBe(0);
    expect(run.out).toContain("SECRET_KEY");
    expect(run.out + run.err).not.toContain("DO_NOT_LOG_THIS_VALUE");
  }
});
test("manifest fixes scaffold only required missing unconditional keys", () => {
  install(queue, {
    env: [
      { key: "REPAIR_KEY", description: "Required" },
      { key: "OPTIONAL", description: "Optional", optional: true },
      { key: "CONDITIONAL", description: "Conditional", when: "enabled" },
    ],
  });
  const file = join(root, ".env.example");
  expect(
    JSON.parse(cli("--queue", "--fix", "--dry-run", "--json").out).repairs[0]
      .status,
  ).toBe("planned");
  expect(existsSync(file)).toBe(false);
  expect(cli("--queue", "--fix").out).toContain("APPLIED");
  expect(readFileSync(file, "utf8")).toBe("REPAIR_KEY=\n");
  expect(JSON.parse(cli("--queue", "--fix", "--json").out).repairs).toEqual([]);
});
test("unsupported, malformed and escaped manifests stay isolated", () => {
  install(custom, {}, {}, 9);
  write(join(folder(queue), "manifest.json"), "{");
  expect(diagnose({ root }).checks.map((c) => c.status)).toEqual([
    "fail",
    "warn",
  ]);
  install(
    queue,
    {},
    { exports: { "./manifest.json": "./../other/manifest.json" } },
  );
  expect(diagnose({ root }).exitCode).toBe(1);
  install(queue, {}, { name: "impersonator" });
  expect(listPackages({ root })[0]?.state).toBe("invalid");
});
test("short official selectors and exact third-party selectors are independent", () => {
  install(custom, { peers: [{ name: "missing", range: "^1" }] });
  expect(cli("--queue").code).toBe(0);
  const run = cli("--package", custom, "--json");
  expect(run.code).toBe(1);
  expect(JSON.parse(run.out).packages.map((p: PackageInfo) => p.name)).toEqual([
    custom,
  ]);
  expect(cli("--jobs").code).toBe(2);
  expect(cli("--fix").code).toBe(1);
  expect(cli("--list", "--json").code).toBe(0);
  expect(
    JSON.parse(cli("--package", custom, "--queue", "--queue", "--json").out)
      .packages,
  ).toHaveLength(2);
});
test("empty projects and invalid input", () => {
  project({});
  expect(diagnose({ root }).checks).toEqual([]);
  expect(cli().out).toContain("No installed");
  expect(() => diagnose({ root, packages: ["../queue"] })).toThrow(DoctorError);
  write(join(root, "package.json"), "invalid");
  expect(JSON.parse(cli("--json").out).exitCode).toBe(2);
});
