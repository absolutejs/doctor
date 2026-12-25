import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
withConsumer(
  "--recovery",
  { "@absolutejs/recovery": process.env.RECOVERY_SPEC ?? "0.5.0" },
  ({ root, check }) => {
    const now = Date.now();
    const data = {
      package: "@absolutejs/recovery",
      contract: 2,
      kind: "recovery-readiness",
      exerciseAt: now,
      offlineAt: now,
      offlineDue: now + 86400000,
      retentionAt: now,
      scope: "a".repeat(64),
      observedAt: now,
      healthy: true,
      expiresAt: now + 60000,
      backupAt: now,
      drillAt: now,
    };
    for (const [extra, exit] of [
      [{}, 0],
      [{ healthy: false }, 1],
      [{ contract: 1 }, 1],
      [{ retentionAt: now - 65000 }, 1],
      [{ exerciseAt: 1 }, 1],
      [{ offlineDue: now }, 1],
      [{ drillAt: 1 }, 1],
      [{ expiresAt: now + 93600001 }, 1],
    ]) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({ ...data, ...extra }),
      );
      const item = check(
        "",
        ["--recovery", "--evidence", "report.json"],
        exit,
      ).find((c) => c.id.endsWith("/evidence/recovery-readiness"));
      assert.equal(item?.status, exit ? "fail" : "ok");
    }
    const cutover = {
      package: data.package,
      kind: "recovery-cutover",
      contract: 1,
      observedAt: now,
      operation: data.scope,
      scope: data.scope,
      comparison: data.scope,
      revision: 7,
      direction: "forward",
      incident: now - 1000,
      backupAt: now - 4000,
      restoredAt: now - 100,
      recoveryMs: 900,
      backupAgeMs: 3000,
      singleWriter: true,
    };
    for (const [extra, exit] of [
      [{}, 0],
      [{ direction: "rollback" }, 0],
      [{ singleWriter: false }, 1],
      [{ recoveryMs: 0 }, 1],
      [{ direction: "pending" }, 1],
      [{ revision: 0 }, 1],
      [{ comparison: null }, 1],
      [{ backupAt: now }, 1],
      [{ observedAt: now - 61000 }, 1],
    ]) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({ ...cutover, ...extra }),
      );
      const item = check(
        "",
        ["--recovery", "--evidence", "report.json"],
        exit,
      ).find((c) => c.id.endsWith("/evidence/recovery-cutover"));
      assert.equal(item?.status, exit ? "fail" : "ok");
    }
    const workers = {
      backup: "i-" + "a".repeat(17),
      restore: "i-" + "b".repeat(17),
      reconcile: "i-" + "c".repeat(17),
    };
    const fleet = {
      package: data.package,
      kind: "recovery-fleet",
      contract: 1,
      observedAt: now,
      confirmedAt: now,
      fleet: "b".repeat(64),
      challenge: "c".repeat(64),
      private: true,
      encrypted: true,
      isolatedRestore: true,
      workers,
    };
    for (const [extra, exit] of [
      [{}, 0],
      [{ workers: { ...workers, backup: workers.restore } }, 1],
      [{ confirmedAt: now - 1800001 }, 1],
      [{ private: false }, 1],
      [{ workers: {} }, 1],
      [{ encrypted: false }, 1],
      [{ challenge: "" }, 1],
    ]) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({ ...fleet, ...extra }),
      );
      const item = check(
        "",
        ["--recovery", "--evidence", "report.json"],
        exit,
      ).find((c) => c.id.endsWith("/evidence/recovery-fleet"));
      assert.equal(item?.status, exit ? "fail" : "ok");
    }
  },
);
