import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--runtime",
  {
    "@absolutejs/runtime": process.env.RUNTIME_SPEC ?? "0.9.0",
    "@absolutejs/router": process.env.ROUTER_SPEC ?? "0.12.0",
  },
  ({ check, run, root }) => {
    const supervisor =
      'import {createRuntime,createMemoryRuntimeJournal} from "@absolutejs/runtime";createRuntime({source:{kind:"directory",root:"PRIVATE_MARKER"},journal:createMemoryRuntimeJournal(),maxConcurrent:2})';
    const gateway =
      'import {createRouter} from "@absolutejs/router";import {createBunGateway} from "@absolutejs/router/bun";createBunGateway({router:createRouter({shards:[{id:"a",url:"PRIVATE_MARKER"}],maxTenants:1}),resolve:()=>null})';
    const scan = (code, name, exit = 0) =>
      check(code, ["--" + name, "--production"], exit);
    assert(
      scan(supervisor, "runtime").some(
        (c) =>
          c.source?.api === "createMemoryRuntimeJournal" && c.status === "warn",
      ),
    );
    assert(
      scan(supervisor.replace(":2", ":0"), "runtime", 1).some(
        (c) => c.source?.api === "createRuntime" && c.status === "fail",
      ),
    );
    assert(
      scan(gateway, "router").some(
        (c) => c.source?.api === "createBunGateway" && c.status === "ok",
      ),
    );
    assert(
      scan(gateway.replace(":1", ":0"), "router", 1).some(
        (c) => c.source?.api === "createRouter" && c.status === "fail",
      ),
    );
    const setup = `import {Database} from "bun:sqlite";
 import {createRuntime,createSqliteRuntimeJournal} from "@absolutejs/runtime";
 const journal=createSqliteRuntimeJournal(new Database("host.sqlite"),"test");
 const runtime=createRuntime({source:{kind:"directory",root:"."},journal,maxConcurrent:1,spawn:async()=>{process.exit(42)}});
 `;
    run(root, ["-e", setup + 'await runtime.ensure("tenant");'], 42);
    run(root, [
      "-e",
      setup +
        `
 import assert from "node:assert/strict";
 import {createRouter} from "@absolutejs/router";
 const [intent]=runtime.outstanding();assert.equal(intent.key,"tenant");
 await assert.rejects(runtime.ensure("tenant"));
 runtime.reconcile({...intent,reason:"fixture exited",reviewer:"test",confirmedSettled:true});
 assert.equal(journal.list().length,0);await runtime.dispose();
 const router=createRouter({shards:[{id:"a",url:"local"}],perTenantConnectionCap:1});
 const a=router.admit({tenantId:"tenant"});
 assert.equal(router.admit({tenantId:"tenant"}).decision,"capped");
 a.handle.release();assert.equal(router.metrics().shardActiveConnections.a,0);
 `,
    ]);
    console.log(
      "Installed Doctor, Runtime crash recovery and Router admission passed",
    );
  },
);
