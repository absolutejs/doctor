import { test, expect } from "bun:test";
import { aiReport } from "../src/aiEvidence.js";
test("preflight results require a consistent bounded route count", () => {
  const inspect = (outcome: string, checked = 1, routes = 2) =>
    aiReport({ phase: "preflight", routes, checked, outcome });
  for (const error of [
    "unavailable",
    "capacity",
    "unsupported",
    "cancelled",
    "timeout",
    "rejected",
  ])
    expect(inspect(error)?.status).toBe("fail");
  for (const error of ["invalid", "cancelled", "tools"])
    expect(inspect(error, 0, 0)?.status).toBe("fail");
  expect(inspect("partial", 2)?.status).toBe("warn");
  expect(inspect("ready", 2)?.status).toBe("ok");
  for (const impossible of [
    inspect("ready"),
    inspect("ready", 0, 0),
    inspect("capacity", 2),
    inspect("ready", 17, 17),
    inspect("partial", -1),
    inspect("__proto__"),
    inspect("ready", 1.5, 1.5),
  ])
    expect(impossible).toBeUndefined();
});
test("stream reports distinguish fallback and reject mixed phases", () => {
  const data = {
    phase: "stream",
    attempts: 2,
    durationMs: 17,
    outcome: "completed",
  };
  expect(aiReport(data)?.status).toBe("warn");
  expect(aiReport({ ...data, attempts: 1 })?.status).toBe("ok");
  for (const outcome of ["cancelled", "failed", "rejected", "incomplete"])
    expect(aiReport({ ...data, outcome })?.status).toBe("fail");
  for (const patch of [
    { attempts: 0 },
    { durationMs: -1 },
    { attempts: 0.1 },
    { routes: 1 },
    { phase: "other" },
    { outcome: "PRIVATE_MARKER" },
  ])
    expect(aiReport({ ...data, ...patch })).toBeUndefined();
});
