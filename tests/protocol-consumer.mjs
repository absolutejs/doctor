import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--mcp",
  {
    "@absolutejs/agent": "0.41.0",
    "@absolutejs/agent-conformance": "0.16.0",
    "@absolutejs/agency": "0.8.0",
    "@absolutejs/mcp": "0.34.1",
    "@absolutejs/a2a": "0.4.0",
    "@absolutejs/webmcp": "0.3.2",
    "@absolutejs/agents-mcp": "0.2.4",
    "@absolutejs/rate-limit": "0.8.3",
    "@absolutejs/auth": "0.113.3",
    "@absolutejs/execution": "0.16.0",
    "@absolutejs/agent-runtime": "0.3.0",
    "drizzle-orm": "1.0.0-rc.6",
    elysia: "2.0.0-rc.1",
    typebox: "1.4.8",
  },
  ({ check, root, run }) => {
    const source = `
import {createMcpClient,verifyBearer,createMcpOAuthProvider,createMemoryMcpOAuthTokenStore} from "@absolutejs/mcp";
import {createLocalMcpAuthorization} from "@absolutejs/mcp/local-auth";
import {serveMcpStdio} from "@absolutejs/mcp/stdio";
import {discoverA2aAgent,createA2aClient,createDrizzleA2aTaskStore} from "@absolutejs/a2a";
import {createWebMcpRegistry,bootstrapWebMcpHttpActions} from "@absolutejs/webmcp";
import {createWebMcpActionServer} from "@absolutejs/webmcp/server";
import {createAgentsMcpServer} from "@absolutejs/agents-mcp";
import {createMcpClient as client} from "@absolutejs/agent/mcp";
import {discoverA2aAgent as discover} from "@absolutejs/agent/a2a";
import {createWebMcpRegistry as registry} from "@absolutejs/agent/webmcp";
createMcpClient({url:"https://PRIVATE_MARKER@example.test/mcp",authorization:{headers(){}},headers:{Authorization:"PRIVATE_MARKER"}});
verifyBearer({request:req,issuer:"https://example.test",verify:()=>undefined});
createMcpOAuthProvider({clientId:"client",clientSecret:"PRIVATE_MARKER",endpoint:"https://example.test",redirectUri:"https://example.test/cb",store:createMemoryMcpOAuthTokenStore(),fetch(){},onAuthorize(){}});
createLocalMcpAuthorization({issuer:"http://example.test"});
serveMcpStdio({maxMessageBytes:32});
discoverA2aAgent("http://untrusted.test",{timeoutMs:0});
createDrizzleA2aTaskStore(db,{namespace:"bad-name"});
createA2aClient({agentCard:{name:"test",description:"test",version:"1",skills:[],defaultInputModes:[],defaultOutputModes:[],supportedInterfaces:[{protocolBinding:"JSONRPC",protocolVersion:"1.0",url:"https://example.test"}],capabilities:{extensions:[{uri:"PRIVATE_MARKER",required:true}]}}});
const tools=createWebMcpRegistry({allowUnreviewed:true});
tools.register(tool,{exposedTo:["https://example.test/path"]});
bootstrapWebMcpHttpActions({actionBasePath:"//evil.test/",manifestPath:"/tools.json"});
createWebMcpActionServer({authorize:()=>true});
createAgentsMcpServer({packageRegistry:{endpoint:"http://example.test"}});
client({url:"https://example.test/mcp",maxResponseBytes:1024});
discover("https://example.test");
const reg=registry(); reg.registerAll(list,{exposedTo:["http://example.test"]});
`;
    const flags = ["--mcp", "--a2a", "--webmcp", "--agents-mcp", "--agent"];
    const rows = check(source, [...flags, "--production"], 1).filter(
      (c) => c.source,
    );
    function row(pkg, label, status, match) {
      const c = rows.find(
        (c) => c.package === "@absolutejs/" + pkg && c.label === label,
      );
      assert.equal(c?.status, status, label + " " + c?.detail);
      if (match) assert(c.detail.includes(match), c.detail);
    }
    row("mcp", "createMcpClient", "fail", "one authority");
    row("mcp", "verifyBearer", "warn", "audience");
    row("mcp", "createMcpOAuthProvider", "warn", "in-memory");
    row("mcp", "createLocalMcpAuthorization", "fail");
    row("mcp", "serveMcpStdio", "fail", "maxMessageBytes");
    row("a2a", "discoverA2aAgent", "fail", "timeoutMs");
    row("a2a", "createA2aClient", "fail", "required A2A extension");
    row("a2a", "createDrizzleA2aTaskStore", "fail", "namespace");
    row("webmcp", "createWebMcpRegistry", "warn", "unreviewed");
    row("webmcp", "createWebMcpRegistry.register", "fail", "exposedTo");
    row("webmcp", "bootstrapWebMcpHttpActions", "fail", "actionBasePath");
    row("webmcp", "createWebMcpActionServer", "fail", "unconditional");
    row(
      "agents-mcp",
      "createAgentsMcpServer",
      "fail",
      "packageRegistry.endpoint",
    );
    row("agent", "createMcpClient", "warn","Upgrade MCP");
    row("agent", "discoverA2aAgent", "warn","Upgrade for scoped execution");
    row("agent", "createWebMcpRegistry.registerAll", "fail", "exposedTo");
    assert(
      check(source, ["--a2a"], 1).every(
        (c) => !c.source || c.package === "@absolutejs/a2a",
      ),
    );
    assert(!check(source, [...flags, "--metadata-only"]).some((c) => c.source));
    const report = JSON.parse(
      run(root, [
        "-e",
        readFileSync(
          new URL("./protocol-fixture.mjs", import.meta.url),
          "utf8",
        ),
      ]),
    );
    assert.equal(Object.values(report.suites).flat().length, 15);
    function evidence(data, exit = 1) {
      writeFileSync(join(root, "protocol.json"), JSON.stringify(data));
      return check(
        "",
        ["--agent-conformance", "--evidence", "protocol.json"],
        exit,
      ).find((r) => r.id.includes("/evidence/"));
    }
    const accepted = evidence(report, 0);
    assert.equal(accepted.status, "ok");
    for (const name of Object.keys(report.suites))
      assert(accepted.detail.includes(name));
    for (const [name, results] of Object.entries(report.suites)) {
      const failed = structuredClone(report);
      failed.suites[name][0] = false;
      const result = evidence(failed);
      assert.equal(result.status, "fail");
      assert(
        result.detail.includes(
          {
            "a2a-1.0": "a2a/protocol-version",
            "mcp-2025-11-25": "mcp/negotiated-version",
            "webmcp-2026-07-draft": "webmcp/input-before-effect",
          }[name],
        ),
      );
    }
    assert(
      evidence({
        ...report,
        suites: { PRIVATE_MARKER: [false] },
      }).detail.includes("valid local report"),
    );
    console.log(
      "Installed MCP, A2A, WebMCP and Agents MCP diagnostics and 15 local protocol scenarios passed",
    );
  },
);
