import { test, expect } from "bun:test";
import { voiceReport } from "../src/voice.js";
const pass = {
  checks: 8,
  outcome: "pass",
  failures: [],
  warnings: [],
  providers: 3,
  active: 3,
  degraded: 0,
  sessions: 1,
  failedSessions: 0,
  recovered: 0,
  unresolved: 0,
  media: true,
  routing: true,
};
test("Voice requires coherent redacted counts and gate categories", () => {
  expect(voiceReport(pass)?.status).toBe("ok");
  for (const invalid of [
    { providers: 2 },
    { active: -1 },
    { checks: 0 },
    { failedSessions: 2 },
    { active: 0.5 },
    { warnings: ["providers"] },
    { outcome: "fail", failures: [] },
    { outcome: "warn", warnings: ["PRIVATE_MARKER"] },
    { outcome: "fail", failures: ["media", "media"] },
    { routing: 1 },
    { media: undefined },
  ])
    expect(voiceReport({ ...pass, ...invalid })).toBeUndefined();
});
test("Voice distinguishes missing evidence and recovered attempts from failures", () => {
  for (const patch of [
    { active: 0 },
    { sessions: 0 },
    { recovered: 2 },
    { media: false },
    { routing: false },
    { outcome: "warn", warnings: ["latency"] },
  ])
    expect(voiceReport({ ...pass, ...patch })?.status).toBe("warn");
  for (const patch of [
    { failedSessions: 1 },
    { degraded: 1 },
    { unresolved: 1 },
    {
      outcome: "fail",
      failures: [
        "media",
        "sessions",
        "latency",
        "providers",
        "fallback",
        "routing",
        "other",
      ],
    },
  ])
    expect(voiceReport({ ...pass, ...patch })?.status).toBe("fail");
});
