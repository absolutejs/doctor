import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { runDiagnostics } from "@absolutejs/doctor";
const { scans, components } = JSON.parse(readFileSync("cases.json", "utf8"));
for (let i = 0; i < scans.length; i += 5) {
  const batch = scans.slice(i, i + 5);
  const code = batch
    .map(({ path, api, args }, j) => {
      const [factory, method] = api.split(".");
      return (
        `import {${factory} as f${j}} from "${path}";` +
        (method
          ? `const client${j}=f${j}(${factory === "defineAgentStack" ? components : '{audience:"local"}'});`
          : "") +
        args
          .map(
            (a) =>
              (method ? "client" + j + "." + method : "f" + j) + "(" + a + ");",
          )
          .join("")
      );
    })
    .join("\n");
  writeFileSync(
    "app.ts",
    'import {createMemoryAgentRuntimeStore} from "@absolutejs/agent-runtime";' +
      code +
      '\nthrow Error("NEVER_EXECUTE")',
  );
  const report = await runDiagnostics({
    packages: [...new Set(batch.map((b) => b.pkg))],
    envKeys: [],
  });
  assert(!JSON.stringify(report).includes("PRIVATE_MARKER"));
  for (const [index, { path, api }] of batch.entries()) {
    const rows = report.checks.filter(
      (c) =>
        c.source?.line === index + 1 &&
        c.source?.from === path &&
        c.source.api === api,
    );
    assert.deepEqual(
      rows.map((c) => c.status),
      ["ok", "fail", "skip"],
      api + " " + rows[0]?.detail,
    );
  }
}
const agency = await import("@absolutejs/agency");
const authority = agency.createAgentDelegationAuthority({
  audience: "local",
  store: agency.createMemoryAgentDelegationStore(),
  now: () => 100,
});
const input = {
  audience: "local",
  issuerAgentId: "a",
  subjectAgentId: "b",
  userId: "u",
  expiresAt: 200,
  scopes: ["read"],
  effects: ["lookup"],
  resourceTypes: ["order"],
  spendLimit: { amountMinor: 1, currency: "USD" },
};
const parent = await authority.issue(input);
const child = { ...input, issuerAgentId: "b", subjectAgentId: "c" };
assert.equal((await authority.delegate(parent.delegationId, child)).depth, 1);
await assert.rejects(authority.issue({ ...input, expiresAt: 100 }), /future/);
await assert.rejects(
  authority.delegate(parent.delegationId, { ...child, scopes: ["write"] }),
  /escalates/,
);
await authority.revoke(parent.delegationId);
await assert.rejects(
  authority.delegate(parent.delegationId, child),
  /inactive/,
);
const agent = await import("@absolutejs/agent");
const stack = agent.defineAgentStack([
  { name: "worker", instance: 1, capability: "operations" },
]);
assert.equal(stack.get("worker"), 1);
assert.throws(() => stack.get("missing"), /Unknown/);
const { createAgentRuntimeEffectExecutor } = await import(
  "@absolutejs/execution"
);
assert.throws(
  () => createAgentRuntimeEffectExecutor({ store: { durable: false } }),
  /Durable/,
);
const { createAgentRuntime } = await import("@absolutejs/agent-runtime");
assert.throws(
  () =>
    createAgentRuntime({
      effects: { durable: true, lookup() {}, submit() {}, cancel() {} },
      driverSpend() {},
      leaseMs: 2147483648,
    }),
  /Invalid run limits/,
);
const { createAgentPlaygroundHandler } = await import(
  "@absolutejs/agent-control"
);
const playground = createAgentPlaygroundHandler({
  adapter: {},
  plans: {},
  authorize() {
    return undefined;
  },
});
assert.equal(
  (await playground(new Request("https://local.test/agent-playground"))).status,
  401,
);
const { authorizeAgentSandboxAction: authorize } = await import(
  "@absolutejs/agent-sandbox"
);
const cap = {
  kind: "http",
  id: "a",
  origins: ["https://local.test"],
  methods: ["GET"],
  pathPrefixes: ["/api"],
};
const action = {
  kind: "http",
  capabilityId: "a",
  requestId: "r",
  method: "GET",
  url: "https://local.test/api/x",
};
authorize(cap, action);
assert.throws(
  () => authorize(cap, { ...action, url: "https://local.test/apix" }),
  /not granted/,
);
const { createAIGateway } = await import("@absolutejs/ai-gateway");
let touched = false;
const gateway = createAIGateway({
  apiKey: "local",
  client: {
    query() {
      touched = true;
    },
    transaction() {
      touched = true;
    },
  },
  organization: "org",
  project: "p",
  storage: "accept-openai-retention",
  zeroDataRetention: false,
  budgetRounding: "ceil-per-attempt",
  price: {
    organization: "org",
    project: "p",
    approvedBy: "a",
    version: "v",
    termsId: "t",
    currency: "USD",
    model: "gpt-5.4-mini-2026-03-17",
    tier: "default",
    billing: "flat-text-only",
    validFrom: 1,
    expiresAt: 4102444800000,
    inputMicrosPerMillion: 1,
    cachedMicrosPerMillion: 0,
    outputMicrosPerMillion: 1,
  },
});
await assert.rejects(
  gateway.run(
    { expiresAt: Date.now() + 30000, maxOutputTokens: 16 },
    async () => {
      touched = true;
    },
  ),
);
assert.equal(touched, false);
const ai = await import("@absolutejs/ai");
let turns = 0,
  calls = 0;
const result = await ai.withZeroCostSpend(
  { kind: "synthetic", maxMicros: 0, allow: () => true },
  () =>
    ai.generateAIWithTools({
      model: "local",
      messages: [{ role: "user", content: "lookup" }],
      contextPolicy: false,
      maxTurns: 2,
      provider: {
        async *stream(params) {
          assert.equal(params.model, "local");
          if (++turns === 1)
            yield { type: "tool_use", id: "t", name: "lookup", input: {} };
          else yield { type: "text", content: "complete" };
          yield {
            type: "done",
            stopReason: turns === 1 ? "tool_use" : "end_turn",
          };
        },
      },
      tools: {
        lookup: {
          execution: "read-only",
          description: "local",
          inputSchema: { type: "object", properties: {} },
          handler: async () => {
            calls++;
            return "ok";
          },
        },
      },
    }),
);

assert.equal(result.text, "complete");
assert.equal(calls, 1);
assert.equal(turns, 2);
assert.equal(typeof ai.streamAIWithTools, "function");
console.log(
  scans.length + " packed API cases plus local runtime guards passed",
);
