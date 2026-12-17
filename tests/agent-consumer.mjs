import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--agent",
  {
    "@absolutejs/agent": process.env.AGENT_SPEC ?? "0.40.0",
    "@absolutejs/agent-runtime": "0.3.0",
    "@absolutejs/agent-control": "0.7.0",
    "@absolutejs/agent-inbox": "0.4.0",
    "@absolutejs/agent-sandbox": "0.2.4",
    "@absolutejs/agent-memory": "0.2.0",
    "@absolutejs/mcp": "0.34.1",
    "@absolutejs/a2a": "0.4.0",
    "@absolutejs/agency": "0.8.0",
    "@absolutejs/auth": "0.113.0",
    "@absolutejs/execution": "0.16.0",
    "drizzle-orm": "1.0.0-rc.6",
    elysia: "2.0.0-rc.1",
  },
  ({ root, check, run }) => {
    const flags = [
      "--agent",
      "--agent-runtime",
      "--agent-control",
      "--agent-memory",
      "--agent-inbox",
      "--agent-sandbox",
      "--mcp",
      "--a2a",
      "--production",
    ];
    const prefix = `
 import {defineAgentStack} from "@absolutejs/agent";
 import {createAgentRuntime as runtime,createMemoryAgentRuntimeStore as ram} from "@absolutejs/agent/runtime";
 import {createAgentRuntimeWorker} from "@absolutejs/agent-runtime";
 import {createAgentControlHandler} from "@absolutejs/agent-control";
 import {createAgentMemory} from "@absolutejs/agent-memory";
 import {createAgentInbox} from "@absolutejs/agent-inbox";
 import {createAgentSandbox} from "@absolutejs/agent-sandbox";
 import {createMcpHandler,createMemoryMcpTaskStore} from "@absolutejs/mcp";
 import {createA2aHandler} from "@absolutejs/a2a";
 `;
    const broken =
      prefix +
      `
 defineAgentStack([{name:"PRIVATE_MARKER",capability:"trust",instance:{}},{name:"PRIVATE_MARKER",capability:"trust",instance:{}}]);
 const r=runtime({store:ram(),driver:{next:async()=>{}},effects:{execute:async()=>{}}});
 r.start({actor:user,agent:pin,goal:"PRIVATE_MARKER",input:{},budget:{costMicros:-1}});
 createAgentRuntimeWorker({runtime:r,pollIntervalMs:0});
 createAgentControlHandler({operations:db,control:plane});
 createAgentMemory({store:db,authorize:false});
 createAgentInbox({store:db,verifiers:{example:{verify:null}}});
 createAgentSandbox({store:db,adapters:{process:{execute:false}},resolveCredential:async()=>""});
 createMcpHandler({authorize:async()=>({ok:false,reason:"denied"}),issuer:"https://PRIVATE_MARKER@example.org",tools:()=>({PRIVATE_MARKER:{inputSchema:{}}})});
 createA2aHandler({taskStore:db,agentCard:{supportedInterfaces:[],capabilities:{pushNotifications:true}}});`;
    const all = check(broken, flags, 1).filter((c) => c.source);
    for (const api of [
      "defineAgentStack",
      "createAgentRuntime.start",
      "createAgentRuntimeWorker",
      "createAgentControlHandler",
      "createAgentMemory",
      "createAgentInbox",
      "createAgentSandbox",
      "createMcpHandler",
      "createA2aHandler",
    ])
      assert(
        all.some((c) => c.label === api && c.status === "fail"),
        api + JSON.stringify(all.map((c) => [c.label, c.status])),
      );
    assert(
      all.some(
        (c) =>
          c.label === "createAgentRuntime" && c.detail.includes("in-memory"),
      ),
    );
    assert(all.some((c) => c.detail.includes("budget.costMicros")));
    assert(
      !check(broken, ["--agent", "--metadata-only"]).some((c) => c.source),
    );
    const focused = check(broken, ["--agent-runtime"], 1).filter(
      (c) => c.source,
    );
    assert(
      focused.length === 1 && focused[0].label === "createAgentRuntimeWorker",
    );
    const valid =
      prefix +
      `
 const r=runtime({store:ram(),driver:{next:async()=>{}},effects:{execute:async()=>{}}});
 r.start({goal:"PRIVATE_MARKER",input:1,actor:{userId:"u",agentId:"a",tenantId:"t"},agent:{descriptorId:"1",descriptorVersion:"v",descriptorDigest:"d"},budget:{actions:0}});
 createMcpHandler({authorize:async()=>({ok:false,reason:"denied"}),issuer:"https://example.test",path:"/mcp",serverInfo:{name:"n",version:"1"},tools:()=>({PRIVATE_MARKER:{description:"demo",handler:()=>"",inputSchema:{}}}),tasks:{store:createMemoryMcpTaskStore(),authorizationKey:()=>"",shouldCreate:()=>false}});`;
    const scan = check(valid, flags);
    assert(
      scan.some(
        (c) => c.label === "createAgentRuntime.start" && c.status === "ok",
      ),
    );
    assert(
      scan.some(
        (c) => c.label === "createMcpHandler" && c.detail.includes("in-memory"),
      ),
    );
    assert(
      check(valid.replace("actions:0", ""), flags).some(
        (c) => c.label === "createAgentRuntime.start" && c.status === "warn",
      ),
    );
    const report = JSON.parse(
      run(root, [
        "-e",
        `import {PRODUCTION_AGENT_CAPABILITIES as caps,inspectAgentReadiness as inspect,defineAgentStack as stack} from "@absolutejs/agent";console.log(JSON.stringify(await Promise.all([[],caps.map(capability=>({name:capability,capability,instance:{}})),caps.map(capability=>({name:capability,capability,instance:{},productionReady:()=>true}))].map(rows=>inspect(stack(rows))))))`,
      ]),
    );
    const evidence = (data, status) => {
      writeFileSync(join(root, "report.json"), JSON.stringify(data));
      const row = check(
        "",
        ["--agent", "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      ).find((c) => c.id.includes("/evidence/"));
      assert.equal(row?.status, status, row?.detail);
      return row;
    };
    assert(evidence(report[0], "fail").detail.includes("authorization"));
    evidence(report[1], "warn");
    evidence(report[2], "ok");
    evidence({ ...report[2], observedAt: 0 }, "fail");
    evidence({ ...report[2], missing: ["PRIVATE_MARKER"] }, "fail");
    console.log(
      "Published stack evidence and offline agent, runtime, memory, control, inbox, sandbox, MCP and A2A checks passed",
    );
  },
);
