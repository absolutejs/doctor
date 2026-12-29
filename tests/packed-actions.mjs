import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { runDiagnostics } from "@absolutejs/doctor";
export const {
  scans,
  receivers,
  prelude = "",
} = JSON.parse(readFileSync("cases.json", "utf8"));
for (let i = 0; i < scans.length; i += 5) {
  const batch = scans.slice(i, i + 5);
  const code = batch
    .map(({ path, api, args }, j) => {
      const [factory, method] = api.split(".");
      return (
        `import {${factory} as f${j}} from "${path}";` +
        (method
          ? `const client${j}=f${j}(${receivers[factory] ?? "config"});`
          : "") +
        args
          .map(
            (a) =>
              (method ? "client" + j + "." + method : "f" + j) + "(" + a + ");",
          )
          .join("")
      );
    })
    .join("\n");
  writeFileSync("app.ts", prelude + code + '\nthrow Error("NEVER_EXECUTE")');
  const report = await runDiagnostics({
    packages: [...new Set(batch.map((b) => b.pkg))],
    envKeys: [],
  });
  assert(!JSON.stringify(report).includes("PRIVATE_MARKER"));
  for (const [index, { path, api, pkg }] of batch.entries()) {
    const rows = report.checks.filter(
      (c) =>
        c.package === pkg &&
        c.source?.line === index + 1 &&
        c.source?.from === path &&
        c.source.api === api,
    );
    assert.deepEqual(
      rows.map((c) => c.status),
      [api === "createPostgresAuditSink" ? "skip" : "ok", "fail", "skip"],
      api + " " + JSON.stringify(rows.map((row) => row.detail?.slice(0, 60))),
    );
  }
}
