import { test, expect } from "bun:test";
import { agentReport, inspectAgent } from "../src/agent.js";
import { visitCalls } from "../src/source.js";
function inspect(
  pkg: string,
  api: string,
  config: string,
  production = true,
  version?: string,
) {
  const file = "index.ts";
  const from = "@absolutejs/" + pkg;
  const checks: ReturnType<typeof inspectAgent>[] = [];
  visitCalls(
    file,
    "import {" + api + ' as use} from "' + from + '";use(' + config + ")",
    (call) => {
      const check = inspectAgent(
        call,
        { file, path: file, line: 1, id: "1", label: "test" },
        from.split("/").slice(0, 2).join("/"),
        production,
        version,
      );
      if (check) checks.push(check);
    },
  );
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!;
}
test("agent components distinguish incomplete stacks, invalid names and dynamic lists", () => {
  const row = '{name:"PRIVATE_MARKER",instance:{},capability:"trust"}';
  const check = (config: string) =>
    inspect("agent", "defineAgentStack", config);
  expect(check("[" + row + "]").status).toBe("warn");
  expect(check("[" + row + "," + row + "]").status).toBe("fail");
  expect(check("[...dynamic]").status).toBe("skip");
  expect(check('[{name:"a",capability:"invalid"}]').status).toBe("fail");
  expect(check("[]").detail).toContain("authorization");
});
test("storage checks follow factory ownership and respect production mode", () => {
  const from = "agent-memory",
    api = "createAgentMemory";
  const input = "{authorize(){return false},store:db,maxTtlMs:25}";
  expect(inspect(from, api, input).status).toBe("warn");
  expect(inspect(from, api, input, false).status).toBe("skip");
  expect(inspect(from, api, input.replace("25", "0")).status).toBe("fail");
  expect(
    inspect(from, api, input.replace("authorize", "PRIVATE_MARKER")).detail,
  ).toContain("authorize");
});
test("MCP registry checks stay inert and bind each tool to its handler and schema", () => {
  const check = (tools: string, extra = "") =>
    inspect(
      "agent/mcp",
      "mcpServer",
      '{authorize:async()=>({ok:false,reason:"denied"}),issuer:"https://example.test",serverInfo:{name:"test",version:"1"},path:"/mcp",' +
        tools +
        extra +
        "}",
    );
  const tool =
    'PRIVATE_MARKER:{execution:"read-only",description:"PRIVATE_MARKER",handler(){throw Error()},inputSchema:{}}';
  expect(check("async tools(){return {" + tool + "}}").status).toBe("ok");
  expect(
    check("tools:()=>({" + tool.replace("handler", "broken") + "})").status,
  ).toBe("fail");
  expect(check("tools:()=>({" + tool + "," + tool + "})").status).toBe("fail");
  expect(
    check(
      "tools:()=>({" +
        tool.replace("inputSchema", "authorization:{},inputSchema") +
        "})",
    ).detail,
  ).toContain("agency");
  expect(check("tools:()=>({...conditional})").status).toBe("skip");
  expect(check("tools:buildTools").status).toBe("skip");
  expect(check("tools:()=>({})", ",tasks:{store:db}").detail).toContain(
    "authorizationKey",
  );
});
test("A2A requires matching protocol fields on a single interface and advertised capabilities", () => {
  const check = (rows: string) =>
    inspect(
      "a2a",
      "createA2aHandler",
      "{authorize:()=>null,taskStore:db,sendMessage:()=>null,agentCard:{capabilities:{pushNotifications:true,extendedAgentCard:true},supportedInterfaces:[" +
        rows +
        "]}}",
    );
  const result = check(
    '{protocolVersion:"1.0",protocolBinding:"OTHER"},{protocolBinding:"JSONRPC",protocolVersion:"0.3"}',
  );
  for (const field of ["pushNotifications", "extendedAgentCard", "JSONRPC"])
    expect(result.detail).toContain(field);
  expect(
    check('{protocolVersion:"1.0",protocolBinding:"JSONRPC"}').detail,
  ).not.toContain("JSONRPC");
});
test("evidence rejects unknown, duplicate, conflicting and extraneous private fields", () => {
  const data = {
    package: "@absolutejs/agent",
    kind: "agent-readiness",
    contract: 1,
    observedAt: Date.now(),
    missing: [],
    unchecked: [],
  };
  expect(agentReport(data)?.status).toBe("ok");
  expect(agentReport({ ...data, unchecked: ["trust"] })?.status).toBe("warn");
  expect(agentReport({ ...data, missing: ["sandbox"] })?.status).toBe("fail");
  for (const patch of [
    { missing: ["PRIVATE_MARKER"] },
    { missing: ["trust", "trust"] },
    { unchecked: ["trust"], missing: ["trust"] },
    { notes: "PRIVATE_MARKER" },
  ])
    expect(agentReport({ ...data, ...patch })).toBeUndefined();
});

test("constant decisions and tenant keys are flagged only with literal evidence", () => {
  const sandbox = (grant: string) =>
    inspect(
      "agent-sandbox",
      "createAgentSandbox",
      "{store:db,verifyGrant:" +
        grant +
        ',resolveCredential:async()=>"",adapters:{process:{execute(){}}}}',
    );
  expect(sandbox("async()=>true").detail).toContain("unconditional");
  expect(sandbox("grant=>grant.valid").detail).not.toContain("unconditional");
  const result = inspect(
    "mcp",
    "createMcpHandler",
    '{path:"/mcp",issuer:"https://example.test",serverInfo:{name:"a",version:"1"},authorize:async()=>({ok:false,reason:"denied"}),tools:()=>({}),tasks:{store:db,authorizationKey:async()=>"PRIVATE_MARKER",shouldCreate:()=>true}}',
  );
  expect(result.status).toBe("warn");
  expect(result.detail).toContain("caller");
});
test("Runtime requires durable recovery and per-step spend through both entry points", () => {
  for (const name of ["agent-runtime", "agent/runtime"]) {
    const base = "store:db,driver:{next(){}}";
    const bad = inspect(
      name,
      "createAgentRuntime",
      "{" + base + ",effects:{execute(){}}}",
    );
    expect(bad.detail).toContain("driverSpend");
    expect(bad.detail).toContain("effects.lookup");
    expect(
      inspect(
        name,
        "createAgentRuntime",
        "{" +
          base +
          ",driverSpend(){},effects:{durable:true,submit(){},lookup(){},cancel(){}}}",
      ).status,
    ).not.toBe("fail");
  }
});
test("live operator surfaces require mutation grants", () => {
  for (const api of [
    "createAgentControlHandler",
    "createAgentControlConsoleHandler",
    "createAgentPlaygroundHandler",
  ]) {
    expect(
      inspect(
        "agent-control",
        api,
        "{authorize(){},operations:{},adapter:{},plans:{},control:{},data:{}}",
      ).detail,
    ).toContain("authorizeMutation");
  }
});
test("older Runtime and Control pins receive migration warnings", () => {
  expect(
    inspect(
      "agent/runtime",
      "createAgentRuntime",
      "{store:db,driver:{next(){}},effects:{execute(){}}}",
      true,
      "0.44.0",
    ).detail,
  ).toContain("Upgrade Runtime");
  expect(
    inspect(
      "agent-control",
      "createAgentControlHandler",
      "{operations:db,authorize(){},control:{}}",
      true,
      "0.7.0",
    ).detail,
  ).toContain("Upgrade Agent Control");
});

test("Sandbox 0.3 checks host identity, lifecycle and custom isolation without disclosing configured values", () => {
  for (const from of ["agent-sandbox", "agent/sandbox"]) {
    const review = (config: string) =>
      inspect(from, "createAgentSandbox", config);
    const minimal =
      "store:db,verifyGrant:verify,resolveCredential:resolve,adapters:{process:{execute(){}}}";
    const bad = review("{" + minimal + "}");
    expect(bad.status).toBe("fail");
    expect(bad.detail).toContain("verifyIsolation");
    expect(bad.detail).toContain("checkActive");
    expect(
      review(
        "{" +
          minimal +
          ",verifyIsolation:check,scope:verified,authorize:approve,checkActive:check,project:pick}",
      ).status,
    ).not.toBe("fail");
    expect(
      inspect(
        from,
        "createLinuxProcessAdapter",
        '{image:"PRIVATE_MARKER",supervisor:"valid",memoryMiB:513}',
      ).detail,
    ).toContain("digest");
    expect(
      inspect(
        from,
        "createLinuxWorkspaceAdapter",
        '{root:"/srv/private",helper:"/srv/private/PRIVATE_MARKER"}',
      ).status,
    ).toBe("fail");
    expect(
      inspect(
        from,
        "createPostgresAgentSandboxOperationStore",
        "{client:pg,results:{load(){}}}",
      ).detail,
    ).toContain("results.save");
    expect(
      inspect(from, "createFetchAgentSandboxAdapter", "{fetch:foo}").status,
    ).toBe("fail");
    expect(inspect(from, "createFetchAgentSandboxAdapter", "").status).not.toBe(
      "fail",
    );
  }
});

test("managed Sandbox accepts defaults and rejects invalid isolation, quotas and pins", () => {
  for (const from of ["agent-sandbox", "agent/sandbox"]) {
    const review = (input: string) =>
      inspect(from, "createManagedSandboxRuntime", input);
    expect(review("{}").status).not.toBe("fail");
    for (const bad of [
      '{backend:"microvm",kernel:{path:"/boot/kernel",sha256:"PRIVATE_MARKER"}}',
      '{backend:"unknown"}',
      "{quota:{tenantEntries:200000}}",
      '{image:"latest"}',
      "{reapMs:0}",
      "{maxConcurrent:30}",
    ]) {
      const check = review(bad);
      expect(check.detail).not.toContain("PRIVATE_MARKER");
      expect(check.status).toBe("fail");
    }
  }
});

test("Memory 0.3 checks both entry points, live protection and versioned delivery", () => {
  for (const [pkg, v] of [
    ["agent-memory", "0.3.0"],
    ["agent/memory", "0.48.0"],
  ] as const) {
    const review = (config: string) =>
      inspect(pkg, "createAgentMemory", config, true, v);
    const fields =
      'mode:"live",epoch:"cutover3",store:db,verifyActor:verify,authorize:permit,validateWrite:validate,maxTtlMs:3000,codec:{encode(){},decode(){}}';
    expect(review("{" + fields + "}").status).not.toBe("fail");
    const index =
      'index:{versioned:true,destination:"private",project(){},apply(){},search(){}}';
    expect(
      review("{" + fields + ",authorizeAdmin:check," + index + "}").status,
    ).not.toBe("fail");
    expect(review("{" + fields + "," + index + "}").status).toBe("fail");
    for (const bad of [
      fields.replace("live", "synthetic"),
      fields.replace("maxTtlMs", "other"),
      fields.replace("verifyActor", "other"),
      fields.replace("validateWrite", "other"),
      fields.replace("encode", "other"),
      fields.replace("cutover3", "BAD"),
      fields + ",authorizeAdmin:check," + index.replace("true", "false"),
    ]) {
      const result = review("{" + bad + "}");
      expect(result.status).toBe("fail");
      expect(result.detail).not.toContain("private");
    }
  }
});

test("Inbox 0.5 validates both entry points while preserving legacy diagnostics", () => {
  for (const [pkg, v] of [
    ["agent-inbox", "0.5.0"],
    ["agent/inbox", "0.49.0"],
  ] as const) {
    const review = (fields: string) =>
      inspect(pkg, "createAgentInbox", "{" + fields + "}", true, v);
    const fields =
      'mode:"live",actor:{tenantId:"private",agentId:"a",userId:"u"},verifyActor:verify,authorize:allow,verifyReview:review,verifyCompletion:confirm,store:db,verifiers:{},codec:{encode(){},decode(){}}';
    expect(review(fields).status).not.toBe("fail");
    expect(
      review(
        fields.replace(
          "verifyCompletion:confirm",
          "runtime:{submit(){},lookup(){},cancel(){}}",
        ),
      ).status,
    ).not.toBe("fail");
    for (const bad of [
      fields.replace("live", "synthetic"),
      fields.replace("verifyActor", "other"),
      fields.replace("authorize", "other"),
      fields.replace("verifyCompletion", "other"),
      fields.replace("tenantId", "other"),
      fields.replace("decode", "other"),
      fields + ",maxBodyBytes:1048577",
      fields + ",runtime:{submit(){}}",
      fields.replace("store:db", "store:{durable:false}"),
    ]) {
      const r = review(bad);
      expect(r.status).toBe("fail");
      expect(r.detail).not.toContain("private");
    }
  }
  expect(
    inspect(
      "agent-inbox",
      "createAgentInbox",
      "{store:db,verifiers:{}}",
      true,
      "0.4.1",
    ).status,
  ).not.toBe("fail");
});
