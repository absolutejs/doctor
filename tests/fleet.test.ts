import { test, expect } from "bun:test";
import { fleetReport, jobReport } from "../src/fleet.js";
import { workerMember, workerFleet, trackJobRecovery } from "../src/workers.js";

const pkg = "@absolutejs/queue";
function worker() {
  return {
    diagnostics: () =>
      ({
        package: pkg,
        kind: "queue-worker",
        observedAt: Date.now(),
        contract: 1,
        mode: "automatic",
        polls: 1,
        active: 0,
        capacity: 1,
        handlers: 1,
        leaseMs: 100,
        oldestActiveMs: 0,
        oldestPollMs: 0,
        pendingPolls: 0,
        tickErrors: 0,
        lastTickFailed: false,
        lostClaims: 0,
        completed: 0,
        retried: 0,
        deadLettered: 0,
        reaped: 0,
        draining: false,
      }) as const,
  };
}
test("fleet membership is independent of responses and cannot be refreshed by repacking", () => {
  const a = worker(),
    b = worker();
  const x = workerMember(1, a),
    y = workerMember(2, b);
  const fleet = workerFleet(pkg, 2, [x, y]);
  const check = (members: unknown[], extra: object = {}) =>
    fleetReport(pkg, "queue-worker", { ...fleet, members, ...extra })?.status;
  expect(check([y, x])).toBe("ok");
  expect(check([x])).toBe("fail");
  expect(check([])).toBe("fail");
  expect(check([x, workerMember(2, a)])).toBe("fail");
  expect(check([x, { ...y, slot: 1 }])).toBe("fail");
  for (const change of [
    { observedAt: Date.now() - 61000 },
    { observedAt: Date.now() + 5000 },
    { polls: 0 },
    { mode: "manual" },
    { draining: true },
    { mode: "disabled", polls: 0 },
    { pendingPolls: 1, oldestPollMs: 101 },
    { lastTickFailed: true, tickErrors: 1 },
  ]) {
    expect(check([x, { ...y, report: { ...y.report, ...change } }])).toBe(
      "fail",
    );
  }
  for (const change of [
    { kind: "compute-pool" },
    { contract: 2 },
    { package: "wrong" },
    { active: -1 },
  ]) {
    expect(
      check([x, { ...y, report: { ...y.report, ...change } }]),
    ).toBeUndefined();
  }
  expect(check([x, { ...y, report: { ...y.report, reaped: 1 } }])).toBe("warn");
  expect(check([x, y], { expected: 129 })).toBeUndefined();
  expect(() => workerMember(0, a)).toThrow();
  expect(() => workerFleet(pkg, 129, [])).toThrow();
});
test("manual retries need a previous failure observation of the same persisted job", async () => {
  let job = {
    id: "PRIVATE_MARKER",
    status: "dead" as "dead" | "done",
    attempts: 2,
    createdAt: 7,
  };
  const store = { get: async () => job };
  const capture = trackJobRecovery(store, job.id);
  expect(jobReport(await capture())?.status).toBe("fail");
  job = { ...job, status: "done", attempts: 0 };
  const result = await capture();
  expect(jobReport(result)?.status).toBe("ok");
  expect(JSON.stringify(result)).not.toContain(job.id);
  expect(jobReport(await trackJobRecovery(store, job.id)())?.status).toBe(
    "fail",
  );
  job.createdAt++;
  expect((await capture()).state).toBe("mismatch");
  expect((await trackJobRecovery(store, "other")()).state).toBe("mismatch");
});
test("unavailable and concurrent lookups fail closed", async () => {
  const read = trackJobRecovery({ get: async () => undefined }, "job");
  const first = read();
  expect((await read()).state).toBe("unavailable");
  expect((await first).state).toBe("missing");
  expect((await trackJobRecovery({}, "job")()).state).toBe("unsupported");
  const error = await trackJobRecovery(
    {
      get: async () => {
        throw Error("PRIVATE_MARKER");
      },
    },
    "job",
  )();
  expect(error.state).toBe("unavailable");
  expect(JSON.stringify(error)).not.toContain("PRIVATE_MARKER");
});
