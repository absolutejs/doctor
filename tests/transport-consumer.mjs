import assert from "node:assert/strict";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
for (const key of ["SYNC_BUS_PG_TEST_URL", "SYNC_BUS_REDIS_TEST_URL"]) {
  const endpoint = new URL(process.env[key]);
  assert(
    ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname),
    "Use disposable loopback services",
  );
}
withConsumer(
  "--sync",
  {
    "@absolutejs/sync": process.env.SYNC_SPEC ?? "4.2.0",
    "@absolutejs/sync-bus-redis": "0.1.6",
    "@absolutejs/sync-bus-pg": "0.2.8",
    elysia: "2.0.0-rc.1",
    postgres: "3.4.9",
  },
  ({ root, check, run }) => {
    copyFileSync(
      join(import.meta.dir, "fixtures/replica.mjs"),
      join(root, "replica.mjs"),
    );
    for (const transport of ["redis", "pg"]) {
      const channel = "doctor_" + crypto.randomUUID().replaceAll("-", "");
      run(root, [
        "-e",
        `const children=["A","B"].map(id=>Bun.spawn([process.execPath,"replica.mjs","${transport}","${channel}",id],{stderr:"inherit"})); if((await Promise.all(children.map(c=>c.exited))).some(code=>code!==0))process.exit(1)`,
      ]);
      for (const id of ["A", "B"]) {
        const delivery = check("", [
          "--sync",
          "--evidence",
          channel + id + ".delivery.json",
        ]);
        assert.equal(
          delivery.find((c) => c.id.endsWith("/evidence/delivery"))?.status,
          "ok",
        );
        for (const failed of ["rollback", "missing"]) {
          const checks = check(
            "",
            ["--sync", "--evidence", channel + id + "." + failed + ".json"],
            1,
          );
          const finding = checks.find((c) =>
            c.id.endsWith("/evidence/delivery"),
          );
          assert.equal(finding.status, "fail");
          assert.match(
            finding.detail,
            failed === "rollback" ? /write/ : /timeout/,
          );
        }
        const result = check("", [
          "--sync",
          "--evidence",
          channel + id + ".json",
        ]);
        assert.equal(
          result.find((c) => c.id.endsWith("/evidence/roundtrip"))?.status,
          "ok",
        );
      }
      console.log(transport, "both directions verified");
    }
  },
);
