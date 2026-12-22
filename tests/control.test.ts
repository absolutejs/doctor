import { expect, test } from "bun:test";
import {
  controlArguments,
  controlApis,
  inspectControl,
  controlReport,
} from "../src/control.js";
import { visitCalls } from "../src/source.js";
import {
  conformanceSuites,
  executionAdapterSuites,
  inspectAgentConformance,
} from "@absolutejs/agent-conformance";
function scan(
  name: string,
  api: string,
  args: string,
  production = true,
  version?: string,
) {
  const from = "@absolutejs/" + name;
  const results: ReturnType<typeof inspectControl>[] = [];
  visitCalls(
    "test.ts",
    "import {" + api + ' as use} from "' + from + '";use(' + args + ")",
    (call) => {
      const res = inspectControl(
        call,
        { file: "test.ts", path: "test.ts", id: "1", line: 1, label: "test" },
        from.split("/").slice(0, 2).join("/"),
        production,
        version,
      );
      if (res) results.push(res);
    },
    { optionsArguments: controlArguments },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!;
}
test("authorization callbacks and worker leases", () => {
  expect(controlApis("@absolutejs/agency-extra")).toHaveLength(0);
  expect(scan("agency", "createAgency", "opts").status).toBe("skip");
  expect(
    scan(
      "agency",
      "createAgency",
      "{policy:{evaluate(){}},store:{},defaultLeaseTtlMs:1}",
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "agency/authzen",
      "createAuthzenPolicyDecisionPoint",
      '{evaluationEndpoint:"https://PRIVATE_MARKER@host.test"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "execution",
      "createEffectAdapterInstallationRegistry",
      "{store:{},adapters:{},verifyCredentialAlias:()=>true,verifyMandate:check}",
    ).detail,
  ).toContain("unconditional");
  expect(
    scan(
      "execution",
      "createExecutionQueueHandler",
      "{store:{},handlers:{job:()=>{}},leaseMs:20,heartbeatMs:20}",
    ).detail,
  ).toContain("below leaseMs");
  expect(
    scan(
      "execution",
      "createEffectRecoveryOperations",
      "{store:{},authorize:()=>false}",
    ).detail,
  ).toContain("verifyEvidence");
  expect(
    scan(
      "agent/execution",
      "createEffectAdapterRegistry",
      "{store:{get(){},save(){},list(){}},verifyEvidence:async()=>true}",
      false,
    ).status,
  ).toBe("ok");
});
test("discovery defaults and trust policy proof dependencies", () => {
  expect(
    scan("agent-discovery", "createAgentRegistry", "{store:{}}").status,
  ).toBe("fail");
  expect(
    scan(
      "agent-discovery",
      "createAgentRegistry",
      "{store:{get(){},upsert(){},remove(){},list(){}},requireVerified:false}",
    ).status,
  ).toBe("warn");
  expect(
    scan(
      "agent-trust",
      "compileGuardedAgentContext",
      '{values:[],dataPolicy:{sink:"output",allowedPurposes:["data"],requireVerifiedProof:true}}',
    ).detail,
  ).toContain("verifyProof");
  expect(
    scan("agent-conformance", "runTrustConformance", "()=>fixture").status,
  ).toBe("ok");
});
test("execution evidence requires every complete suite and rejects unknown keys", () => {
  const rows = executionAdapterSuites.map((suite) => ({
    suite,
    observedAt: Date.now(),
    passed: conformanceSuites[suite]!.length,
    failed: 0,
    results: conformanceSuites[suite]!.map((name) => ({ name, passed: true })),
  }));
  const report = inspectAgentConformance(rows, "execution-adapter");
  expect(controlReport(report)?.status).toBe("ok");
  for (const row of rows) {
    const suites = { ...report.suites };
    delete suites[row.suite];
    expect(controlReport({ ...report, suites })?.status).toBe("fail");
    for (const v of [[], [true], row.results.map(() => 1)])
      expect(
        controlReport({ ...report, suites: { ...suites, [row.suite]: v } }),
      ).toBeUndefined();
  }
  expect(
    controlReport({ ...report, suites: { constructor: [true] } }),
  ).toBeUndefined();
  expect(controlReport({ ...report, extra: "PRIVATE_MARKER" })).toBeUndefined();
});

test("control sources, driver capabilities and reconciliation cannot silently omit hooks", () => {
  expect(
    scan(
      "agency",
      "createAgentControlPlane",
      '{store:db,sources:[{name:"one",inventory(){}}]}',
    ).detail,
  ).toContain("sources.revoke");
  expect(
    scan(
      "execution",
      "createEffectAdapterExecutionHandler",
      '{driver:{adapterId:"one",version:"1",capabilities:{compensation:true},execute(){}},installations:db,resolveCredential(){}}',
    ).detail,
  ).toContain("driver.compensate");
  expect(
    scan(
      "execution",
      "createEffectAdapterReconciliationRuntime",
      '{drivers:[{adapterId:"one",provider:"test",version:"1"}]}',
    ).detail,
  ).toContain("drivers.query");
  expect(
    scan(
      "execution",
      "createEffectAdapterRegistry",
      "{store:{get(){},list(){}},verifyEvidence:check}",
    ).detail,
  ).toContain("store.save");
  expect(
    scan(
      "execution",
      "createExecutionQueueHandler",
      "{handlers:{job:handle},store:db,leaseMs:2}",
    ).detail,
  ).toContain("default heartbeat");
});
test("each installed conformance runner emits a recognized, redacted report", async () => {
  const library = await import("@absolutejs/agent-conformance");
  const reports = [];
  for (const [name, run] of Object.entries(library)) {
    if (!/^run\w+Conformance$/.test(name) || typeof run !== "function")
      continue;
    const runner = run as (
      create: () => never,
    ) => Promise<import("@absolutejs/agent-conformance").ConformanceReport>;
    reports.push(
      await runner(() => {
        throw Error("PRIVATE_MARKER");
      }),
    );
    expect(scan("agent-conformance", name, "false").status).toBe("fail");
  }
  expect(reports.length).toBe(Object.keys(conformanceSuites).length);
  const data = inspectAgentConformance(reports);
  expect(JSON.stringify(data)).not.toContain("PRIVATE_MARKER");
  expect(controlReport(data)?.status).toBe("fail");
});
test("every execution path checks dispatch authorization and handler shape", () => {
  for (const name of ["agent/execution", "execution"])
    for (const api of [
      "createEffectWorker",
      "compensateEffect",
      "createExecutionQueueHandler",
    ]) {
      const config =
        'workerId:"w",effectId:"e",store:{},handlers:{send:{execute(){},compensate(){}}}';
      expect(scan(name, api, "{" + config + "}").detail).toContain(
        "authorizeDispatch",
      );
      expect(
        scan(name, api, "{" + config + ",authorizeDispatch(){}}").status,
      ).not.toBe("fail");
    }
  expect(
    scan("execution", "createAgentRuntimeEffectExecutor", "{store:{}}").detail,
  ).toContain("authorize");
});

test("Discovery and Trust 0.3 through both consumer paths", () => {
  for (const [prefix, version] of [
    ["agent-", "0.3.0"],
    ["agent/", "0.50.0"],
  ] as const) {
    const d = (opts: string) =>
      scan(prefix + "discovery", "createAgentRegistry", opts, true, version);
    const t = (api: string, args: string) =>
      scan(prefix + "trust", api, args, true, version);
    expect(
      d(
        "{store:db,verifier:{verify:check},authorize:permit,maxSignatureAgeMs:5000}",
      ).status,
    ).not.toBe("fail");
    for (const options of [
      "{store:db,verifier:{verify:check}}",
      "{store:db,authorize:()=>true,verifier:{verify:check},maxSignatureAgeMs:1}",
      "{store:db,authorize:permit,verifier:{verify:check},maxSignatureAgeMs:0}",
    ])
      expect(d(options).status).toBe("fail");
    const host =
      '{scope:{tenantId:"t",userId:"u",agentId:"a",runId:"r"},verifyProof:check}';
    const policy = '{sink:"agent.actions",allowedPurposes:["data"]}';
    expect(t("enforceAgentTrustPolicy", "v," + policy).status).toBe("fail");
    expect(
      t("enforceAgentTrustPolicy", "v," + policy + "," + host).status,
    ).not.toBe("fail");
    expect(
      t("compileGuardedAgentContext", "{values:[],evidence:" + host + "}")
        .status,
    ).not.toBe("fail");
    expect(
      t("compileGuardedAgentContext", "{values:[],verifyProof:check}").status,
    ).toBe("fail");
    expect(
      t(
        "compileGuardedAgentContext",
        "{values:[],evidence:" + host.replace("check", "()=>true") + "}",
      ).status,
    ).toBe("fail");
  }
});

test("tenant event ratings and denial gates require live checks", () => {
  expect(
    scan(
      "agent-reputation",
      "createAgentReputation",
      '{tenantId:"t",maxAgeMs:500,authorize:()=>true,verifyEvidence:()=>true,store:{}}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "agent-reputation",
      "createAgentReputation",
      '{tenantId:"t",maxAgeMs:500,authorize(){},verifyEvidence(){},store:{get(){},put(){},list(){},update(){}}}',
    ).status,
  ).toBe("ok");
  const fields =
    "minimumScore:60,minimumConfidence:.25,minimumIssuers:1,minimumEvidence:2,maxAssessmentAgeMs:500,assess(){}";
  expect(
    scan("agent-reputation", "createReputationGate", "{" + fields + "}").status,
  ).toBe("ok");
  expect(
    scan(
      "agent-reputation",
      "createReputationGate",
      "{" + fields + ",exceptions:{verify:()=>true}}",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "agent-reputation",
      "createReputationGate",
      "{" + fields.replace(".25", "1.5") + "}",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "execution",
      "createEffectAdapterExecutionHandler",
      "{reputation:()=>true}",
    ).detail,
  ).toContain("reputation");
  for (const from of ["agent-conformance", "agent/conformance"])
    expect(
      scan(
        from,
        "createAgentCertification",
        '{subject:{name:"a",version:"1"},reports:[{}]}',
      ).status,
    ).toBe("fail");
});

test("Agency and Policy require tenant-specific authority", () => {
  for (const [from, v] of [
    ["agency", "0.9.0"],
    ["agent/actions", "0.52.0"],
  ] as const) {
    const bad = scan(
      from,
      "createAgency",
      "{policy:{evaluate(){}},store:{},authorize:()=>true}",
      true,
      v,
    );
    expect(bad.status).toBe("fail");
    expect(bad.detail).toContain("policyRevision");
  }
  for (const [from, v] of [
    ["policy", "0.6.0"],
    ["agent/policy", "0.52.0"],
  ] as const)
    expect(
      scan(from, "createPolicyEngine", "{store:{},adapters:{}}", true, v)
        .status,
    ).toBe("fail");
});
