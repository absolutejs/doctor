import { expect, test } from "bun:test";
import { workerReport } from "../src/workerEvidence.js";

test("worker state preserves simultaneous warnings and current failure", () => {
  const data = {
    kind: "queue-worker",
    active: 1,
    capacity: 1,
    handlers: 1,
    leaseMs: 100,
    oldestActiveMs: 100,
    oldestPollMs: 0,
    pendingPolls: 0,
    tickErrors: 1,
    lastTickFailed: true,
    lostClaims: 1,
    completed: 0,
    polls: 3,
    retried: 0,
    deadLettered: 0,
    reaped: 1,
    mode: "automatic",
    draining: false,
  };
  const report = (change: object) =>
    workerReport("@absolutejs/queue", { ...data, ...change });
  const failed = report({});
  expect(failed?.status).toBe("fail");
  expect(failed?.detail).toMatch(/tick failed.*lease window.*lost claims/);
  expect(report({ lastTickFailed: false })?.status).toBe("warn");
  expect(report({ lastTickFailed: false })?.detail).toContain("succeeded");
  expect(report({ tickErrors: 0 })).toBeUndefined();
  expect(report({ mode: "disabled" })).toBeUndefined();
  expect(report({ mode: "untrusted" })).toBeUndefined();
  expect(report({ active: 0 })).toBeUndefined();
  expect(report({ polls: Infinity })).toBeUndefined();
  expect(workerReport("@absolutejs/compute", data)).toBeUndefined();
});

test("Compute distinguishes capacity, startup, intentional reservation and recovery", () => {
  const data = {
    kind: "compute-pool",
    active: 1,
    capacity: 2,
    ready: 1,
    workers: 1,
    retiring: 0,
    oldestActiveMs: 5,
    pending: 1,
    oldestPendingMs: 5,
    backgroundLimit: 1,
    backgroundPending: 1,
    reservationBlocked: true,
    closed: false,
    lastIncident: null,
    recovered: false,
    stallMs: 10,
    overloads: 0,
    denied: 0,
  };
  const report = (change: object) =>
    workerReport("@absolutejs/compute", { ...data, ...change });
  expect(report({})?.status).toBe("ok");
  expect(report({ oldestPendingMs: 10 })?.status).toBe("warn");
  expect(report({ lastIncident: "STARTUP" })?.status).toBe("fail");
  expect(report({ lastIncident: "TIMEOUT" })?.status).toBe("warn");
  expect(report({ lastIncident: "EXIT", recovered: true })?.status).toBe("ok");
  expect(report({ recovered: true })).toBeUndefined();
  expect(report({ retiring: 1 })).toBeUndefined();
  expect(report({ backgroundPending: 0 })).toBeUndefined();
  expect(report({ lastIncident: "untrusted" })).toBeUndefined();
});
