import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
withConsumer(
  "--recovery",
  { "@absolutejs/recovery": process.env.RECOVERY_SPEC ?? "0.3.0" },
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
  },
);
