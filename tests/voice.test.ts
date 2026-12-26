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

import { voiceAdapters, inspectVoiceAdapter } from "../src/voiceAdapters.js";
import { inspectVoiceMethod } from "../src/voice.js";
import { inspectAlerts } from "../src/syncAlerts.js";
import { voiceCases, extra, grant } from "./voiceCases.js";
import { visitCalls } from "../src/source.js";
import { contracts } from "../src/censusContracts.js";
const loc = { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "test" };
const pkg = "@absolutejs/voice";
test("each pinned adapter has a semantic handler and a fixture", () => {
  const names = contracts
    .filter(([path]) => path.startsWith("voice-") && path !== "voice-tester")
    .map((r) => r[1])
    .sort();
  expect(Object.keys(voiceAdapters).sort()).toEqual(names);
  expect(Object.keys(voiceCases).sort()).toEqual(names);
});
for (const [name, [key, good, bad]] of Object.entries(voiceCases))
  test(name + " option boundary and dynamic value", () => {
    const path = contracts.find(
      ([from, api]) => from.startsWith("voice-") && api === name,
    )![0];
    const states: string[] = [];
    visitCalls(
      "app.ts",
      `import {${name} as use} from "@absolutejs/${path}";` +
        [good, bad, "runtime"]
          .map((v) => "use({" + extra(name) + key + ":" + v + "});")
          .join(""),
      (call) => {
        const errors: string[] = [],
          pending: string[] = [],
          warnings: string[] = [];
        inspectVoiceAdapter(call, errors, pending, warnings);
        states.push(
          errors.length
            ? "fail"
            : warnings.length
              ? "warn"
              : pending.length
                ? "skip"
                : "ok",
        );
      },
    );
    expect(states).toEqual([
      "ok",
      name === "elevenlabs" ? "warn" : "fail",
      "skip",
    ]);
  });
function inspect(code: string, prod = false) {
  const results: string[] = [];
  visitCalls(
    "app.ts",
    code,
    (c) => {
      const r =
        inspectVoiceMethod(c, loc, pkg, prod, "0.16.0") ??
        inspectAlerts(c, loc, pkg, prod, "0.16.0");
      if (r) {
        expect(JSON.stringify(r)).not.toContain("PRIVATE_MARKER");
        results.push(r.status);
      }
    },
    { methods: new Set(["bind", "model", "render", "transcribe"]) },
  );
  return results;
}
test("interruption thresholds, custom cues and route persistence", () => {
  expect(
    inspect(`import {createAcousticBargeInDetector as detector} from "@absolutejs/voice";
 detector();detector({sustainedMs:1,interruptionCues:[]});detector({sustainedMs:0});detector({interruptionCues:["wait",""]});detector(options)`),
  ).toEqual(["ok", "ok", "fail", "fail", "skip"]);
  for (const name of ["postgresVoiceRouteStore", "postgresVoiceProviderLedger"])
    expect(
      inspect(
        `import {${name} as make} from "@absolutejs/voice/spend";make({begin(){}});make({});make(db)`,
      ),
    ).toEqual(["ok", "fail", "skip"]);
});
test("managed bind checks both billing modes, limits and the adapter factory", () => {
  const outer = grant.replace(
    "kind:'standalone',budget:'b',period:'p',maximumMicros:1",
    "kind:'outer',request:{scope:'s',period:'p',maximumMicros:1,id:'r',requestDigest:'hash'}",
  );
  const run = (value: string, fn = "()=>adapter", prod = false) =>
    inspect(
      `import {managedVoiceProviders as setup} from "@absolutejs/voice/spend"; const providers=setup(host);providers.bind(${value},${fn})`,
      prod,
    ).at(-1);
  for (const value of [grant, outer]) {
    expect(run(value)).toBe("ok");
    expect(run(value, "()=>adapter", true)).toBe("skip");
    expect(run(value.replace("maximumMicros:1", "maximumMicros:0"))).toBe(
      "fail",
    );
  }
  for (const value of [
    grant.replace("1000000", "1000001"),
    grant.replace("true", "false"),
    grant.replace("PRIVATE_MARKER", "x".repeat(257)),
    outer.replace("requestDigest:'hash'", "requestDigest:''"),
  ])
    expect(run(value)).toBe("fail");
  expect(run(grant, "null")).toBe("fail");
  expect(run("grant")).toBe("skip");
});

import { ticket, speech, model } from "./voiceCases.js";
test("managed routes compare grant scope, render audio, timeouts and model budgets", () => {
  function route(api: string, t: string, plan: string) {
    const args =
      api === "render"
        ? ",()=>tts,()=>{},signal"
        : api === "transcribe"
          ? ",bytes,()=>stt,signal"
          : ",signal";
    return inspect(
      `import {managedVoiceRouting} from "@absolutejs/voice/spend";const router=managedVoiceRouting(host); router.${api}(${t},${plan}${args})`,
    ).at(-1);
  }
  for (const api of ["render", "transcribe"]) {
    expect(route(api, ticket, speech)).toBe("ok");
    expect(route(api, ticket, speech.replace("8000", "96000"))).toBe("ok");
    expect(route(api, ticket.replace("300000", "300001"), speech)).toBe("fail");
    for (const change of [
      speech.replace("8000", "7999"),
      speech.replace("8000", "96001"),
      speech.replace("actor:'u'", "actor:'x'"),
      speech.replace("raw", "wav"),
      speech.replace("pcm_s16le", "pcm_f32le"),
    ])
      expect(route(api, ticket, change)).toBe("fail");
    expect(route(api, "ticket", "plan")).toBe("skip");
    expect(
      route(api, ticket.replace("{", "{fixedPrompt:'share',"), speech),
    ).toBe(api === "render" ? "ok" : "fail");
  }
  expect(route("model", ticket, model)).toBe("ok");
  for (const change of [
    model.replace("32768", "32769"),
    model.replace("12345678900000", "1"),
    model.replace("maxRequests:1", "maxRequests:2"),
  ])
    expect(route("model", ticket, change)).toBe("fail");
});

test("model policy must match the grant even for locally selected providers", () => {
  const policy =
    "{scope:'t',period:'daily',authorizationId:'id',runId:'run',maxMicros:2,maxRequests:1}";
  const run = (v: string) =>
    inspect(
      `import {managedVoiceRouting} from "@absolutejs/voice/spend"; const router=managedVoiceRouting(host);router.model(${ticket},{grant:{${policy.slice(1,-1)},maxOutputTokens:1,expiresAt:12345678900000},provider,params:{},policy:${v}},signal)`,
    ).at(-1);
  expect(run(policy)).toBe("ok");
  expect(run(policy.replace("maxMicros:2", "maxMicros:1"))).toBe("fail");
  expect(run("policy")).toBe("skip");
});
