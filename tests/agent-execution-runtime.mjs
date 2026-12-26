import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { runDiagnostics } from "@absolutejs/doctor";
const { scans, receivers } = JSON.parse(readFileSync("cases.json", "utf8"));
for (let i = 0; i < scans.length; i += 5) {
  const batch = scans.slice(i, i + 5);
  const code = batch
    .map(({ path, api, args }, j) => {
      const [factory, method] = api.split(".");
      return (
        `import {${factory} as f${j}} from "${path}";` +
        (method
          ? `const client${j}=f${j}(${receivers[factory] ?? "config"});`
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
    'import {createMemoryAgentMemoryStore} from "@absolutejs/agent-memory";import {createMemoryAgentRuntimeStore} from "@absolutejs/agent-runtime";' +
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
      [api === "createPostgresAuditSink" ? "skip" : "ok", "fail", "skip"],
      api + " " + JSON.stringify(rows.map((row) => row.detail?.slice(0, 60))),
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

{
  const { createAgentMemory, createMemoryAgentMemoryStore } = await import(
    "@absolutejs/agent-memory"
  );
  const memory = createAgentMemory({
    mode: "synthetic",
    epoch: "epoch001",
    store: createMemoryAgentMemoryStore(),
    verifyActor: () => true,
    authorize: () => true,
  });
  const actor = { tenantId: "tenant", userId: "user", agentId: "agent" };
  const scope = { ...actor, namespace: "orders" };
  assert.equal(await memory.get(actor, scope, "missing"), undefined);
  await assert.rejects(
    memory.get(actor, { ...scope, tenantId: "other" }, "missing"),
    /Cross-tenant/,
  );
  await assert.rejects(
    memory.put({ requestId: "old:request", key: "k" }),
    /epoch/,
  );

  const { createAgentInboxWebhookHandler: webhook } = await import(
    "@absolutejs/agent-inbox"
  );
  let delivered = 0;
  const handler = webhook(
    async (e) => {
      assert.equal(e.source, "orders");
      delivered++;
    },
    { source: "orders", maxBodyBytes: 2 },
  );
  const post = (body) =>
    handler(
      new Request("https://inbox.test", {
        method: "POST",
        body,
        headers: { "x-event-id": "i", "x-event-type": "read" },
      }),
    );
  assert.equal((await post("ok")).status, 202);
  assert.equal((await post("bad")).status, 413);
  assert.equal(delivered, 1);
  assert.throws(
    () => webhook(async () => {}, { source: "orders", timeoutMs: 60001 }),
    /Invalid inbox/,
  );

  const { submitAgentDocument } = await import("@absolutejs/agent-discovery");
  const id = "https://agent.test/card";
  const submit = async (returned) =>
    submitAgentDocument({
      registryUrl: "https://registry.test",
      document: { document: { id }, signatures: [] },
      fetch: async (_, init) => {
        assert.equal(init.redirect, "error");
        return Response.json({ accepted: true, id: returned });
      },
    });
  assert.equal((await submit(id)).accepted, true);
  await assert.rejects(submit("other"), /Unconfirmed/);

  const { validateAgentExchangeInput, validateAgentExchangeRequest } =
    await import("@absolutejs/agent-exchange");
  const { input, options, request, report } = JSON.parse(
    readFileSync("contracts.json", "utf8"),
  );
  validateAgentExchangeInput(input, options);
  validateAgentExchangeRequest(request, options);
  assert.throws(() =>
    validateAgentExchangeInput({ ...input, expiresAt: 201 }, options),
  );
  assert.throws(() =>
    validateAgentExchangeRequest({ ...request, maximumUses: 2 }, options),
  );
  const { inspectAgentConformance } = await import(
    "@absolutejs/agent-conformance"
  );
  assert.deepEqual(inspectAgentConformance([report]).suites["agent-action"], [
    true,
    true,
    true,
    true,
  ]);
  assert.throws(
    () => inspectAgentConformance([{ ...report, passed: 3 }]),
    /Inconsistent/,
  );
  const { compileGuardedAgentContext } = await import(
    "@absolutejs/agent-trust"
  );
  const evidence = {
    scope: { ...actor, runId: "r" },
    verifyProof: () => false,
  };
  assert.deepEqual(
    await compileGuardedAgentContext({ evidence, values: [] }),
    [],
  );
  const instruction = {
    value: "test",
    authority: "system",
    purpose: "instruction",
    provenance: {
      source: "fixture",
      sourceType: "web",
      retrievedAt: "2020-01-01T00:00:00Z",
    },
    transformations: [],
    taints: [],
  };
  await assert.rejects(
    compileGuardedAgentContext({
      evidence,
      values: [{ ...instruction, purpose: "data", taints: ["secret"] }],
    }),
    /Sensitive context denied/,
  );
  await assert.rejects(
    compileGuardedAgentContext({ evidence, values: [instruction] }),
    /denied|Invalid agent trust/,
  );
}

{
  const {
    protocolSamples: { assessment, snapshot, packages, coaz, catalog },
  } = JSON.parse(readFileSync("contracts.json", "utf8"));
  let unexpected = 0;
  const external = () => {
    unexpected++;
    throw Error("Unexpected external operation");
  };
  const { createA2aClient } = await import("@absolutejs/a2a");
  const scope = { tenantId: "t", callerId: "c" };
  const endpoint = {
    url: "https://a.test/rpc",
    protocolBinding: "JSONRPC",
    protocolVersion: "1.0",
    tenant: "t",
  };
  const agentCard = {
    name: "local",
    version: "1",
    description: "test",
    skills: [],
    defaultInputModes: ["text"],
    defaultOutputModes: ["text"],
    capabilities: {},
    supportedInterfaces: [endpoint],
  };
  const clientConfig = {
    agentCard,
    scope,
    execution: { classify: () => "read-only" },
    allowedOrigins: ["https://a.test"],
    fetch: external,
  };
  assert.throws(
    () =>
      createA2aClient({
        ...clientConfig,
        agentCard: {
          ...agentCard,
          supportedInterfaces: [{ ...endpoint, tenant: "other" }, endpoint],
        },
      }),
    /Tenant mismatch/,
  );
  const client = createA2aClient({
    ...clientConfig,
    agentCard: {
      ...agentCard,
      supportedInterfaces: [{ ...endpoint, tenant: undefined }],
    },
  });
  const bound = createA2aClient({
    ...clientConfig,
    fetch: async (_, init) => {
      const { id, params } = JSON.parse(init.body);
      return Response.json({
        id,
        jsonrpc: "2.0",
        result: { tenant: params.tenant },
      });
    },
  });
  assert.equal(
    (await bound.getTask({ id: "id", tenant: "other" })).tenant,
    "t",
  );
  await assert.rejects(
    client.getTask({ id: "id", tenant: "other" }),
    /Tenant mismatch/,
  );
  const { createAgentReputation, validateAssessment } = await import(
    "@absolutejs/agent-reputation"
  );
  validateAssessment(assessment);
  assert.throws(
    () => validateAssessment({ ...assessment, issuerCount: 3 }),
    /reputation evidence/,
  );
  const reputation = {
    tenantId: "t",
    maxAgeMs: 60000,
    authorize: () => false,
    verifyEvidence: () => false,
    store: {},
  };
  assert(
    createAgentReputation({ ...reputation, issuerWeights: { sample: 1 } }),
  );
  assert.throws(
    () =>
      createAgentReputation({ ...reputation, issuerWeights: { sample: 2 } }),
    /reputation evidence/,
  );
  const { parseRegistryIndex, parsePackageRegistryIndex } = await import(
    "@absolutejs/agents-mcp"
  );
  assert.equal(parseRegistryIndex(snapshot).count, 1);
  assert.equal(parsePackageRegistryIndex(packages).count, 1);
  assert.throws(
    () =>
      parseRegistryIndex({
        ...snapshot,
        count: 2,
        agents: [...snapshot.agents, ...snapshot.agents],
      }),
    /Duplicate agent/,
  );
  assert.throws(
    () => parsePackageRegistryIndex({ ...packages, count: 0 }),
    /count/,
  );
  const { createMcpClient, budgetedMcpTool } = await import("@absolutejs/mcp");
  const mcp = createMcpClient({ url: "https://mcp.test", request: external });
  await assert.rejects(mcp.callTool("read", {}), /Host tool policy/);
  await assert.rejects(mcp.callToolAsTask("read", {}), /Host tool policy/);
  assert.throws(
    () => createMcpClient({ url: "https://mcp.test", timeoutMs: 2147483648 }),
    /client limits/,
  );
  const tool = {
    name: "test",
    execution: "read-only",
    description: "local",
    inputSchema: { type: "object" },
    handler: async () => ({ content: [] }),
  };
  assert.throws(
    () =>
      budgetedMcpTool({
        tool: { ...tool, taskSupport: "required" },
        execute: external,
      }),
    /Budget wrapping/,
  );
  const wrapped = budgetedMcpTool({
    tool,
    budgetPolicy: "explicit",
    execute: async (_, run) => run(),
  });
  await assert.rejects(
    wrapped.handler({ requestId: "id", input: {} }, {}),
    /explicit credit/,
  );
  assert.deepEqual(
    await wrapped.handler({ requestId: "id", input: {}, maxCredits: 1 }, {}),
    { content: [] },
  );
  const { validateCoazTool, createCoazRequest, createAarpClient } =
    await import("@absolutejs/policy");
  const mapping = validateCoazTool(coaz);
  assert.throws(
    () =>
      validateCoazTool({
        ...coaz,
        inputSchema: {
          "x-coaz-mapping": {
            ...mapping,
            subject: [{}, {}],
            context: [{}, {}, {}],
          },
        },
      }),
    /mismatched/,
  );
  await assert.rejects(
    createCoazRequest({
      tool: coaz,
      arguments: {},
      token: {},
      verifyToken: () => false,
      evaluate: external,
    }),
    /verification failed/,
  );
  let calls = 0;
  const policy = createAarpClient({
    trustedOrigins: ["https://policy.test"],
    fetch: async (url, init) => {
      calls++;
      assert.equal(init.redirect, "manual");
      assert.equal(url.origin, "https://policy.test");
      return Response.json({
        task: { id: "id", status_endpoint: "https://policy.test/status" },
      });
    },
  });
  const result = await policy.submit(
    { endpoint: "https://policy.test/request" },
    {},
    "key",
  );
  assert.equal((await policy.status(result.task)).task.id, "id");
  await assert.rejects(
    policy.status({ status_endpoint: "https://other.test/status" }),
    /Untrusted/,
  );
  assert.equal(calls, 2);
  const { createWebMcpEffectCatalog, validateWebMcpTool } = await import(
    "@absolutejs/webmcp"
  );
  const actions = createWebMcpEffectCatalog(catalog);
  assert.equal(
    actions.check({ name: "lookup", annotations: { readOnlyHint: true } })
      .requiresApproval,
    false,
  );
  assert.throws(
    () =>
      actions.check({ name: "update", annotations: { readOnlyHint: true } }),
    /conflicts/,
  );
  assert.throws(
    () =>
      validateWebMcpTool(
        {
          name: "example",
          description: "lookup",
          inputSchema: {},
          execute: external,
        },
        { maxDescriptionLength: 5 },
      ),
    /too long/,
  );
  assert.equal(unexpected, 0);
  writeFileSync(
    "app.ts",
    'import {createMcpClient} from "@absolutejs/mcp";const client=createMcpClient({url:"https://mcp.test"});client.callTool("read",{});',
  );
  const diagnostics = await runDiagnostics({
    packages: ["@absolutejs/mcp"],
    envKeys: [],
  });
  assert.equal(
    diagnostics.checks.find(
      (row) => row.source?.api === "createMcpClient.callTool",
    )?.status,
    "fail",
  );
}

console.log(
  scans.length + " packed API cases plus local runtime guards passed",
);
