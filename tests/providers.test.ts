import { expect, test, beforeEach, afterEach } from "bun:test";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  runDiagnostics,
  diagnose,
  listPackages,
  parseDoctorArgs,
} from "../src/index.js";
let root: string;
const good = {
  id: "local",
  status: "ok" as const,
  label: "Local",
  detail: "ready",
  proposal: { id: "refresh", summary: "Refresh metadata" },
};
const ok = JSON.stringify(good);
function provider(
  name: string,
  body: string,
  version = 1,
  path = "./checks.js",
) {
  const dir = join(root, "node_modules", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({
      name,
      version: "1.0.0",
      absolutejs: { doctorContract: version },
      exports: { ".": "./bad.js", "./diagnostics": { import: path } },
    }),
  );
  writeFileSync(
    join(dir, "checks.js"),
    'import fs from "node:fs";export default {contract:1, async check({scope,signal,root,capabilities}){' +
      body +
      "}}",
  );
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "doctor-provider-"));
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      dependencies: { "@vendor/jobs": "1", "@absolutejs/demo": "1" },
    }),
  );
  provider("@vendor/jobs", "return [" + ok + "];");
});
afterEach(() => rmSync(root, { force: true, recursive: true }));
test("direct providers run once with scopes, proposals and host-owned IDs", async () => {
  provider(
    "@vendor/jobs",
    "return [" +
      ok +
      "," +
      ok +
      '].map(c=>({...c,detail:scope+" "+capabilities.join(",")}));',
  );
  const report = await runDiagnostics({ root });
  expect(report.checks).toEqual([
    {
      ...good,
      package: "@vendor/jobs",
      id: "@vendor/jobs/provider/local",
      detail: "quick local",
    },
  ]);
  expect((await runDiagnostics({ root, all: true })).checks[0]?.detail).toBe(
    "all local",
  );
  expect(
    (await runDiagnostics({ root, packages: ["@vendor/jobs"] })).checks[0]
      ?.detail,
  ).toBe("focused local");
  expect(
    parseDoctorArgs(["--queue", "--fix"], "framework").includeFramework,
  ).toBe(false);
});
test("listing and metadata paths bypass code and unknown contracts are blocked", async () => {
  provider("@vendor/jobs", 'fs.writeFileSync(root+"/ran","1");return [];');
  provider("@absolutejs/demo", "throw Error()", 2);
  expect(listPackages({ root })).toHaveLength(2);
  expect(diagnose({ root }).checks.map((c) => c.status)).toEqual([
    "fail",
    "skip",
  ]);
  expect(
    (await runDiagnostics({ root, metadataOnly: true })).checks[1]?.status,
  ).toBe("skip");
  expect(existsSync(join(root, "ran"))).toBe(false);
  provider("@absolutejs/demo", "return [];", 1, "./../jobs/checks.js");
  expect(
    (await runDiagnostics({ root, packages: ["@absolutejs/demo"] })).exitCode,
  ).toBe(1);
});
test("provider console, exceptions, project .env and inherited secrets stay out of JSON", () => {
  writeFileSync(join(root, ".env"), "DOCTOR_SECRET=local-secret");
  provider(
    "@absolutejs/demo",
    'console.log("hidden");console.error("hidden");throw Error("hidden");',
  );
  provider(
    "@vendor/jobs",
    'console.log("hidden");if(process.env.DOCTOR_SECRET)throw Error();return [' +
      ok +
      "];",
  );
  const result = Bun.spawnSync(
    [process.execPath, join(import.meta.dir, "../src/cli.ts"), "--json"],
    { cwd: root, env: { ...process.env, DOCTOR_SECRET: "parent-secret" } },
  );
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toBe("");
  expect(result.stdout.toString()).not.toContain("hidden");
  expect(JSON.parse(result.stdout.toString()).checks[1].status).toBe("ok");
});
test("malformed, oversize, spoofed and conflicting findings cannot replace another package", async () => {
  for (const body of [
    "return {}",
    "return [{..." + ok + ',package:"@vendor/jobs"}]',
    "return [{..." + ok + ',detail:"x".repeat(70000)}]',
    "return [" + ok + ",{..." + ok + ',status:"fail"}]',
    "process.exit(0)",
  ]) {
    provider("@absolutejs/demo", body);
    const report = await runDiagnostics({ root });
    expect(report.checks.map((c) => c.status)).toEqual(["fail", "ok"]);
  }
});
test("timeout and cancellation stop the provider, later packages still run", async () => {
  provider("@absolutejs/demo", "while(true){}");
  const report = await runDiagnostics({ root, timeoutMs: 800 });
  expect(report.checks[0]?.detail).toContain("timed out");
  expect(report.checks[1]?.status).toBe("ok");
  const cancel = new AbortController();
  setTimeout(() => cancel.abort(), 120);
  expect(
    (await runDiagnostics({ root, signal: cancel.signal })).checks[0]?.detail,
  ).toContain("Cancelled");
}, 10000);
test.skipIf(process.platform === "win32")(
  "timeout kills the provider process group",
  async () => {
    provider(
      "@absolutejs/demo",
      `const child=Bun.spawn([process.execPath,'-e','setTimeout(()=>Bun.write(process.argv[1],"survived"),1700)',root+'/leak']);fs.writeFileSync(root+'/started',String(child.pid));await child.exited;`,
    );
    await runDiagnostics({
      root,
      timeoutMs: 850,
      packages: ["@absolutejs/demo"],
    });
    expect(Number(readFileSync(join(root, "started"), "utf8"))).toBeGreaterThan(
      0,
    );
    await Bun.sleep(1450);
    expect(existsSync(join(root, "leak"))).toBe(false);
  },
);

test("build is an explicit capability for one declared provider only", async () => {
  for (const args of [
    ["--build"],
    ["--all", "--build"],
    ["--demo", "--build", "--list"],
    ["--demo", "--metadata-only", "--build"],
    ["--demo", "--queue", "--build"],
  ])
    expect(() => parseDoctorArgs(args)).toThrow();
  const selected = parseDoctorArgs(["--package", "@vendor/jobs", "--build"]);
  await expect(runDiagnostics({ root, ...selected })).rejects.toThrow(
    "does not declare",
  );
  await expect(runDiagnostics({ root, build: true })).rejects.toThrow(
    "Select one",
  );
  provider(
    "@vendor/jobs",
    "return [{..." + ok + ',detail:capabilities.join(",")}];',
  );
  const file = join(root, "node_modules", "@vendor", "jobs", "package.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.absolutejs.doctorCapabilities = ["build"];
  writeFileSync(file, JSON.stringify(data));
  expect((await runDiagnostics({ root, ...selected })).checks[0]?.detail).toBe(
    "local,build",
  );
  expect((await runDiagnostics({ root, all: true })).checks[0]?.detail).toBe(
    "local",
  );
});

test("focused repair previews, applies and reruns only the selected provider", async () => {
  const target = join(root, "cache");
  provider(
    "@vendor/jobs",
    `return fs.existsSync(root+"/cache")?[]:[{...${ok},status:"fail",proposal:{id:"init",summary:"ignored command",operation:{kind:"mkdir",path:"cache"}}}]`,
  );
  provider("@absolutejs/demo", "throw Error()");
  const options = { root, packages: ["@vendor/jobs"], fix: true };
  const preview = await runDiagnostics({ ...options, dryRun: true });
  expect(preview.repairs?.[0]?.status).toBe("planned");
  expect(existsSync(target)).toBe(false);
  const report = await runDiagnostics(options);
  expect(report.checks).toEqual([]);
  expect(report.exitCode).toBe(0);
  expect(existsSync(target)).toBe(true);
});
test("arbitrary command proposals never reach the executor", async () => {
  provider(
    "@vendor/jobs",
    `return [{...${ok},status:"warn",proposal:{id:"bad",summary:"bad",operation:{kind:"shell",command:"touch bad"}}}]`,
  );
  const report = await runDiagnostics({ root, fix: true });
  expect(report.exitCode).toBe(1);
  expect(report.repairs).toEqual([]);
  expect(existsSync(join(root, "bad"))).toBe(false);
});

import { providerOwnsSource, type Entry } from "../src/discover.js";

test("only explicit boolean opt-in retains shared checks beside a provider", () => {
  const entry: Entry = {
    directory: root,
    info: {
      name: "@absolutejs/example",
      version: "1.0.0",
      contract: 2,
      state: "ready",
    },
    metadata: {},
  };
  expect(providerOwnsSource(entry)).toBe(false);
  entry.providerPath = "checks.js";
  for (const doctorHostChecks of [undefined, false, "true", 1, true]) {
    entry.metadata = { absolutejs: { doctorHostChecks } };
    expect(providerOwnsSource(entry)).toBe(doctorHostChecks !== true);
  }
});

test("providers can review only their own installed source calls and methods", async () => {
  const name = "@vendor/jobs";
  provider(
    name,
    'return arguments[0].reviewSource([{from:"@vendor/jobs",name:"jobs",methods:["send"]},{from:"@vendor/other",name:"other"}],(r,{absent,unknown})=>{ if(r.call.method) r.text("topic");else if(r.get("size")===unknown) r.pending.add("size");else if(r.get("size")!==absent)r.limit("size"); if(r.prod)r.warnings.add("Review production queue") })',
  );
  writeFileSync(
    join(root, "app.ts"),
    `import {jobs as make} from "@vendor/jobs";import {other} from "@vendor/other";other({size:0});const queue=make({size:1});queue.send({topic:""});make({size:dynamic});throw Error("NEVER_EXECUTE")`,
  );
  for (const production of [false, true]) {
    const report = await runDiagnostics({ root, packages: [name], production });
    const rows = report.checks.filter((c) =>
      c.id.startsWith(name + "/provider/"),
    );
    expect(rows.map((r) => r.status)).toEqual([
      production ? "warn" : "ok",
      "fail",
      production ? "warn" : "skip",
    ]);
  }
});
