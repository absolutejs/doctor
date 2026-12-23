import { test, expect } from "bun:test";
import { workerReport } from "../src/workerEvidence.js";
import { jobReport } from "../src/fleet.js";
test("protected recovery evidence accepts only durable confirmed receipts", () => {
  const r = {
    protected: true,
    state: "done",
    attempts: 1,
    receipt: true,
    expired: false,
    durable: true,
  };
  expect(jobReport(r)?.status).toBe("ok");
  for (const state of ["pending", "claimed", "started", "review", "canceled"])
    expect(jobReport({ ...r, state, receipt: false })?.status).toBe("fail");
  for (const change of [
    { receipt: false },
    { durable: false },
    { expired: true },
    { attempts: -1 },
    { protected: false },
  ])
    expect(jobReport({ ...r, ...change })?.status).not.toBe("ok");
});
test("historical interruptions are advisory and synthetic snapshots cannot prove production readiness", () => {
  const r = {
    kind: "queue-worker",
    execution: "protected",
    uncertain: 0,
    active: 0,
    capacity: 1,
    handlers: 1,
    leaseMs: 5000,
    oldestActiveMs: 0,
    oldestPollMs: 0,
    pendingPolls: 0,
    tickErrors: 0,
    lastTickFailed: false,
    draining: false,
    mode: "automatic",
    lostClaims: 0,
    completed: 1,
    polls: 2,
    retried: 0,
    deadLettered: 0,
    reaped: 0,
  };
  const run = (change: object) =>
    workerReport("@absolutejs/queue", { ...r, ...change })?.status;
  expect(run({})).toBe("ok");
  expect(run({ uncertain: 1 })).toBe("warn");
  expect(run({ execution: "synthetic" })).toBe("fail");
  expect(run({ uncertain: -1 })).toBeUndefined();
  expect(run({ execution: "read-only", uncertain: undefined })).toBe("warn");
});
test("Agency completion needs verified receiver agreement", () => {
  const r = {
    protected: true,
    state: "done",
    attempts: 1,
    receipt: true,
    expired: false,
    durable: true,
    authority: "agency",
  };
  expect(jobReport({ ...r, verified: true })?.status).toBe("ok");
  expect(jobReport({ ...r, verified: false })?.status).toBe("fail");
  expect(jobReport(r)).toBeUndefined();
  expect(
    jobReport({ ...r, verified: true, state: "review", receipt: false }),
  ).toBeUndefined();
});
test("reviewed erasure is historical and expired work cannot pass", () => {
  const r = {
    protected: true,
    state: "done",
    attempts: 1,
    receipt: true,
    expired: false,
    durable: true,
    authority: "agency",
    verified: false,
    requestState: "closed",
    requestRevision: 4,
  };
  expect(jobReport(r)?.status).toBe("warn");
  expect(jobReport({ ...r, state: "review", receipt: false })?.status).toBe(
    "fail",
  );
  expect(jobReport({ ...r, verified: true })?.status).toBe("fail");
  expect(jobReport({ ...r, requestRevision: 0 })).toBeUndefined();
  expect(
    jobReport({
      ...r,
      requestState: "expired",
      state: "pending",
      receipt: false,
    })?.status,
  ).toBe("fail");
  expect(
    jobReport({ ...r, requestState: "revoked", verified: true })?.status,
  ).toBe("ok");
});
