import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reviewSchedules } from "../src/schedules.js";
import { parseDoctorArgs } from "../src/command.js";
const strict = "--require-managed-schedules";
test("managed schedule CLI requires a selected source scan", () => {
  for (const mode of [
    [],
    ["--sync"],
    ["--queue", "--metadata-only"],
    ["--queue", "--fix"],
    ["--all", "--list"],
  ])
    expect(() => parseDoctorArgs([...mode, strict])).toThrow();
  expect(parseDoctorArgs(["--queue", strict])).toMatchObject({
    requireManagedSchedules: true,
    production: true,
  });
});
test("strict cross-package schedule scan requires visible ownership and rejects local triggers", () => {
  const root = mkdtempSync(join(tmpdir(), "strict-schedules-"));
  try {
    const good = `import {createPostgresScheduleStore,createManagedScheduler as managed} from '@absolutejs/queue';
 managed({tenant,id,configuration,task,agency:{durable:true,client,actor,tenant,effects,executor},store:createPostgresScheduleStore({query}),authorize:async()=>live(),verifyReview:async()=>review()})`;
    const scan = (code: string, v = "0.15.0") => {
      writeFileSync(join(root, "app.ts"), code);
      return reviewSchedules(root, v).some((c) => c.status === "fail");
    };
    expect(scan(good)).toBe(false);
    expect(scan(good, "0.14.1")).toBe(true);
    for (const code of [
      "",
      good.replace("durable:true", "durable:value"),
      good.replace("client,", ""),
      good.replace("createPostgresScheduleStore({query})", "dynamic"),
      good.replace("task,", "synthetic:true,task,"),
    ])
      expect(scan(code)).toBe(true);
    for (const [pkg, api] of [
      ["queue", "createWakeScheduler"],
      ["sync/scheduled", "scheduled"],
      ["rag", "createRAGSyncScheduler"],
      ["rag", "createManagedRAGTask"],
    ]) {
      expect(
        scan(
          good +
            `;import {${api} as make} from '@absolutejs/${pkg}';make({handoff})`,
        ),
      ).toBe(true);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
