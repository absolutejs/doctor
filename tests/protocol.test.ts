import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectAgent } from "../src/agent.js";

function scan(
  from: string,
  api: string,
  args: string,
  prod = true,
  version?: string,
) {
  const pkg = "@absolutejs/" + from;
  const checks: ReturnType<typeof inspectAgent>[] = [];
  visitCalls(
    "app.ts",
    "import {" + api + ' as use} from "' + pkg + '";use(' + args + ")",
    (call) => {
      const row = inspectAgent(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "a", label: "sample" },
        pkg.split("/").slice(0, 2).join("/"),
        prod,
        version,
      );
      if (row) checks.push(row);
    },
  );
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!;
}
test("MCP separates bearer verification, discovery and interactive authorization", () => {
  const bearer =
    '{issuer:"https://example.test",request:req,verify(){},audience:"app",requiredScope:"read"}';
  expect(scan("mcp", "verifyBearer", bearer).status).toBe("ok");
  expect(
    scan(
      "agent/mcp",
      "verifyBearer",
      bearer.replace("verify(){}", "verify:false"),
    ).status,
  ).toBe("fail");
  expect(scan("mcp", "createMcpClient", "settings").status).toBe("skip");
  expect(
    scan("mcp", "createMcpClient", '{url:"https://example.test"}').status,
  ).toBe("warn");
  expect(
    scan("mcp", "createMcpClient", '{url:"https://example.test"}', false)
      .status,
  ).toBe("ok");
  expect(
    scan(
      "mcp",
      "discoverMcpAuthorization",
      '{endpoint:"http://localhost/mcp",fetch(){}}',
    ).status,
  ).toBe("fail");
  const oauth =
    '{clientId:"id",redirectUri:"http://localhost/cb",scopes:["read"],discovery:{resource:{resource:"https://api.test"},authorizationServer:{authorization_endpoint:"https://login.test",code_challenge_methods_supported:["S256"]}}}';
  expect(scan("mcp", "createMcpAuthorizationRequest", oauth).status).toBe("ok");
  expect(
    scan("mcp", "createMcpAuthorizationRequest", oauth.replace("S256", "plain"))
      .detail,
  ).toContain("PKCE");
  expect(
    scan(
      "mcp/local-auth",
      "createLocalMcpAuthorization",
      '{clientId:"id",oauthPath:"/oauth",issuer:"https://example.test",scope:"r",resource:"resource",directory:"dir"}',
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "mcp/stdio",
      "serveMcpStdio",
      '{config:{tools(){return {}},serverInfo:{name:"demo",version:"1"}},input:stream,caller:user,write(){},maxMessageBytes:256}',
    ).status,
  ).toBe("ok");
});
test("MCP checks negotiation, scope advertisements and stateful elicitation", () => {
  const handler =
    '{issuer:"https://example.test",path:"/mcp",serverInfo:{name:"app",version:"1"},authorize:()=>({ok:false,reason:"denied"}),tools:()=>({tool:{handler(){},inputSchema:{},description:"ok",scope:"PRIVATE_MARKER"}}),scopesSupported:["read"],supportedProtocols:[],elicitation:{enabled:true,store:{},bus:{}}}';
  const row = scan("mcp", "createMcpHandler", handler);
  for (const k of [
    "supportedProtocols",
    "scopes",
    "elicitation.bus.publish",
    "elicitation.store.drop",
  ])
    expect(row.detail).toContain(k);
  expect(
    scan(
      "mcp",
      "createPostgresMcpSessionStore",
      '{namespace:"bad-",client:{query(){}},ttlMs:0}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "mcp",
      "createPostgresMcpTaskStore",
      '{namespace:"ok",client:{query(){}}}',
    ).status,
  ).toBe("ok");
});
test("A2A client checks the negotiated version and every advertised destination", () => {
  const card =
    '{name:"sample",description:"demo",version:"1",defaultInputModes:[],defaultOutputModes:[],skills:[],supportedInterfaces:[{protocolBinding:"JSONRPC",protocolVersion:"1.1",url:"https://example.test"}],capabilities:{extensions:[{uri:"urn:test",required:true}]}}';
  const client =
    '{execution:{classify(){return "read-only"},authorizeWrite(){}},scope:{tenantId:"t",callerId:"c"},allowedOrigins:["https://example.test"],agentCard:' +
    card +
    ',extensions:["urn:test"],protocolVersion:"1.1"}';
  expect(scan("agent/a2a", "createA2aClient", client).status).toBe("ok");
  expect(
    scan("a2a", "createA2aClient", client.replace("1.1", "1.0")).status,
  ).toBe("fail");
  expect(
    scan(
      "a2a",
      "createA2aClient",
      client.replace("https://", "https://PRIVATE_MARKER@"),
    ).status,
  ).toBe("fail");
  expect(scan("a2a", "parseA2aAgentCard", card).status).toBe("ok");
  expect(
    scan("a2a", "validateA2aPushUrl", '"http://localhost/cb"').status,
  ).toBe("ok");
  expect(
    scan("a2a", "validateA2aPushUrl", '"http://example.test/"').status,
  ).toBe("fail");
  expect(
    scan(
      "a2a",
      "createA2aHandler",
      '{execution:{classify(){return "read-only"}},authorize:()=>({ok:true,caller:user,actor:user,tenantId:tenant,callerId:caller,authorizationKey:"PRIVATE_MARKER"}),taskStore:db,agentCard:' +
        card.replace("1.1", "1.0") +
        ",sendMessage(){}}",
    ).status,
  ).toBe("warn");
});
test("WebMCP checks exposure, same-origin actions and atomic credential use", () => {
  expect(scan("webmcp", "tryCreateWebMcpRegistry", "").status).toBe("ok");
  expect(
    scan("agent/webmcp", "createWebMcpRegistry", '{metadataPolicy:"warn"}')
      .status,
  ).toBe("warn");
  expect(
    scan(
      "webmcp",
      "validateWebMcpOrigins",
      '{exposedTo:["https://example.test/path"]}',
    ).status,
  ).toBe("fail");
  const http =
    '{effectCatalog:{check(){}},origin:"https://example.test",actionBasePath:"/api/",tools:[],approval:{confirmPath:"/confirm",requestAssertion(){}}}';
  expect(scan("webmcp", "createWebMcpHttpActionTools", http).status).toBe("ok");
  for (const path of ["//elsewhere.test/", "/api", "/api/?a", "/api/#x"])
    expect(
      scan("webmcp", "createWebMcpHttpActionTools", http.replace("/api/", path))
        .status,
    ).toBe("fail");
  const row = scan(
    "webmcp/server",
    "createWebMcpActionServer",
    '{passkeys:{origin:"https://badexample.test",rpId:"example.test",credentials:{}}}',
  );
  expect(row.detail).toContain("relying party");
  expect(row.detail).toContain("recordCredentialUse");
});
test("Agents MCP checks both registry clients and respects injected clients", () => {
  expect(scan("agents-mcp", "createAgentsMcpServer", "").status).toBe("ok");
  expect(
    scan(
      "agents-mcp",
      "serveAgentsMcpStdio",
      '{endpoint:"http://bad.test",packageRegistry:{cacheTtlMs:-1}}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "agents-mcp",
      "createAgentsMcpServer",
      '{client:{get(){},search(){}},endpoint:"http://unused.test",packageRegistry:{cacheTtlMs:0}}',
    ).status,
  ).toBe("ok");
});

test("MCP execution, grants, tasks and bounded clients", () => {
  const options =
    '{path:"/mcp",issuer:"https://example.test",authorize:()=>({ok:false,reason:"denied"}),serverInfo:{name:"a",version:"1"},tools:()=>({x:{handler(){},inputSchema:{},description:"send",execution:"side-effect"}})}';
  for (const pkg of ["agent/mcp", "mcp"]) {
    expect(scan(pkg, "createMcpHandler", options).status).toBe("fail");
    expect(
      scan(
        pkg,
        "createMcpHandler",
        options.replace("authorize:", "authorizeWrite(){},authorize:"),
      ).status,
    ).not.toBe("fail");
    expect(
      scan(
        pkg,
        "mcpServer",
        options.replace(
          "authorize:",
          "authorizeWrite(){},tasks:{store:{}},authorize:",
        ),
      ).status,
    ).toBe("fail");
    expect(
      scan(
        pkg,
        "createMcpClient",
        '{url:"https://example.test",maxResponseBytes:0}',
      ).status,
    ).toBe("fail");
  }
});
test("Voice execution and bridge checks", () => {
  expect(scan("voice", "createVoiceEndCallTool", "{}").status).toBe("fail");
  expect(
    scan("voice", "createVoiceAgentTool", '{execution:"side-effect"}').status,
  ).toBe("fail");
  expect(
    scan("voice", "createVoiceAgentTool", '{execution:"read-only"}', false)
      .status,
  ).toBe("ok");
  expect(
    scan(
      "voice",
      "createVoiceMCPToolset",
      '{client:{listTools(){},callTool(){}},policies:{send:{execution:"side-effect"}}}',
    ).status,
  ).toBe("fail");
  expect(
    scan("voice", "createVoiceToolRuntime", "{maxRetries:11}").status,
  ).toBe("fail");
});

test("protocol grants and approved destinations are required", () => {
  for (const pkg of ["a2a", "agent/a2a"]) {
    const result = scan(
      pkg,
      "createA2aClient",
      '{agentCard:card,execution:{classify:()=>"side-effect"},allowedOrigins:["https://example.test/path"],scope:{tenantId:"PRIVATE_MARKER"}}',
    );
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("callerId");
    expect(
      scan(
        pkg,
        "createA2aHandler",
        "{authorize:()=>({ok:true,actor:user,authorizationKey:key,caller:user}),taskStore:store,agentCard:card,sendMessage(){},execution:{classify(){}}}",
      ).status,
    ).toBe("fail");
  }
  expect(
    scan(
      "webmcp",
      "bootstrapWebMcpHttpActions",
      '{actionBasePath:"/tools/",manifestPath:"/manifest"}',
    ).status,
  ).toBe("fail");
  expect(
    scan("webmcp/server", "createWebMcpActionServer", '{actions:[{risk:"R1"}]}')
      .detail,
  ).toContain("authorizeWrite");
});

test("Agency-enabled protocols require host business keys", () => {
  for (const [pkg, api, version] of [
    ["a2a", "createA2aHandler", "0.6.0"],
    ["mcp", "createMcpHandler", "0.38.0"],
    ["webmcp/server", "createWebMcpActionServer", "0.5.0"],
  ] as const)
    expect(scan(pkg, api, "{agency:{}}", true, version).detail).toContain(
      "businessKey",
    );
});
