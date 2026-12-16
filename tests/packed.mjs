// Verify the actual standalone CLI and provider worker ship in the tarball.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = mkdtempSync(join(tmpdir(), "doctor-packed-"));
function run(cwd, ...args) {
  const r = Bun.spawnSync([process.execPath, ...args], { cwd });
  assert.equal(r.exitCode, 0, r.stderr.toString());
  return r.stdout.toString();
}
try {
  const archive = join(root, "doctor.tgz");
  run(
    process.cwd(),
    "pm",
    "pack",
    "--ignore-scripts",
    "--quiet",
    "--filename",
    archive,
  );
  mkdirSync(join(root, "plugin"));
  writeFileSync(
    join(root, "plugin", "package.json"),
    JSON.stringify({
      name: "@vendor/jobs",
      version: "1.0.0",
      type: "module",
      absolutejs: { doctorContract: 1 },
      exports: { "./diagnostics": "./checks.js" },
    }),
  );
  writeFileSync(
    join(root, "plugin", "checks.js"),
    `import {defineDiagnostics} from '@absolutejs/doctor';
 export default defineDiagnostics({contract:1,check:({scope})=>[{id:'jobs',status:'ok',label:'Jobs',detail:scope}]});`,
  );
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: {
        "@absolutejs/doctor": "file:./doctor.tgz",
        "@vendor/jobs": "file:./plugin",
      },
    }),
  );
  run(root, "install", "--ignore-scripts");
  const report = JSON.parse(
    run(root, "run", "absolute-doctor", "--package", "@vendor/jobs", "--json"),
  );
  assert.equal(report.checks[0].id, "@vendor/jobs/provider/jobs");
  assert.equal(report.checks[0].detail, "focused");
  console.log("Packed third-party diagnostics passed");
} finally {
  rmSync(root, { force: true, recursive: true });
}
