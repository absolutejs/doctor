import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectCheckpoint } from "../src/checkpoints.js";
function check(
  api: string,
  args: string,
  pkg = "@absolutejs/sync/engine",
  version = "4.6.0",
) {
  const results: ReturnType<typeof inspectCheckpoint>[] = [];
  visitCalls(
    "index.ts",
    "import {" + api + ' as make} from "' + pkg + '";make(' + args + ")",
    (call) =>
      results.push(
        inspectCheckpoint(
          call,
          {
            file: "index.ts",
            path: "index.ts",
            id: "1",
            line: 1,
            label: "test",
          },
          pkg.split("/").slice(0, 2).join("/"),
          true,
          pkg.endsWith("rag") ? "0.40.1" : version,
        ),
      ),
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]?.status;
}
test("production polling rejects legacy and unsafe acknowledgement", () => {
  for (const from of ["engine", "mysql", "sqlite"]) {
    const checkPoll = (config: string) =>
      check("createPollingChangeSource", config, "@absolutejs/sync/" + from);
    expect(checkPoll("{startSeq:10,poll(){}}")).toBe("fail");
    expect(checkPoll("{checkpoint:cp,poll(){}}")).toBe("skip");
    expect(checkPoll("{checkpoint:cp,poll(){},receiver:{accept(){}}}")).toBe(
      "fail",
    );
  }
});
test("scope, review, protected storage and live manager", () => {
  const config =
    "{scope:{tenant:'PRIVATE_MARKER',source:'s',target:'i',account:'a',configuration:'1'},store:{durable:true,read(){},commit(){}},authorize(){},verifyReview(){},validate(){}}";
  expect(check("createSyncCheckpoint", config)).toBe("ok");
  expect(check("createSyncCheckpoint", config.replace("true", "false"))).toBe(
    "fail",
  );
  expect(check("createSyntheticCheckpointStore", "{synthetic:true}")).toBe(
    "fail",
  );
  expect(
    check("createPostgresCheckpointStore", "{query(){},codec:{seal(){}}}"),
  ).toBe("fail");
  for (const input of [
    "{synthetic:true}",
    "{sources:[],collection:c,saveState(){}}",
    "{sources:[],collection:c,tenant:'t',checkpoint(){},retryAttempts:11}",
  ])
    expect(check("createRAGSyncManager", input, "@absolutejs/rag")).toBe(
      "fail",
    );
  expect(
    check(
      "createRAGSyncManager",
      "{sources:[],collection:c,tenant:'t',checkpoint(){}}",
      "@absolutejs/rag",
    ),
  ).toBe("ok");
});
test("production flags local triggers and missing managed schedule proof", () => {
  const common = "tenant:'t',id:'PRIVATE_MARKER',configuration:'v1'";
  const rag = "@absolutejs/rag";
  expect(check("scheduled", "{engine:e}", "@absolutejs/sync/scheduled")).toBe(
    "warn",
  );
  expect(check("createRAGSyncScheduler", "{manager:m,schedules:[]}", rag)).toBe(
    "warn",
  );
  expect(
    check("createRAGSourceSchedule", "{sourceId:'s',enqueue(){}}", rag),
  ).toBe("warn");
  expect(
    check("createManagedSyncTask", "{" + common + ",engine:{},run(){}}"),
  ).toBe("fail");
  expect(
    check(
      "createManagedSyncTask",
      "{" + common + ",engine:{},run(){},lookup(){}}",
    ),
  ).toBe("ok");
  const task =
    "{" +
    common +
    ",sourceId:'s',manager:{},handoff:{enqueue(){},authorizeJob(){}}}";
  expect(check("createManagedRAGTask", task, rag)).toBe("ok");
  expect(
    check("createManagedRAGTask", task.replace("authorizeJob(){}", ""), rag),
  ).toBe("fail");
});

test("inspect reactive limits and literal scope without exposing scope values", () => {
  expect(check("createSyncEngine", "{}")).toBe("ok");
  expect(check("createSyncEngine", "{reactiveRecheckMs:9}")).toBe("fail");
  expect(check("createSyncEngine", "{reactiveCache:{ttlMs:-1}}")).toBe("fail");
  const query =
    "{key:x=>x.id,run:()=>[],authorize:()=>true,accessScope:()=>({scope:'PRIVATE_MARKER',share:true})}";
  expect(check("defineReactiveQuery", query)).toBe("fail");
  expect(
    check(
      "defineReactiveQuery",
      query.replace("share:true", "permissionRevision:'1',share:true"),
    ),
  ).toBe("skip");
  expect(check("defineReactiveQuery", "{key:x=>x.id,run:()=>[]}")).toBe("warn");
});

test("durable clients require scoped sessions and protected mobile stores", () => {
  const client = "@absolutejs/sync/client";
  expect(
    check("openSyncSession", '{identity:{actor:"PRIVATE_MARKER"}}', client),
  ).toBe("fail");
  expect(check("createSyncClient", "{durable:{namespace,store}}", client)).toBe(
    "fail",
  );
  expect(
    check("runHeadlessSync", "{session,synthetic:true}", client + "/headless"),
  ).toBe("fail");
  expect(check("createExpoSyncLocalStore", "{}", "@absolutejs/sync-expo")).toBe(
    "fail",
  );
  expect(
    check(
      "configureCapacitorBackgroundSync",
      "{}",
      "@absolutejs/sync-capacitor",
    ),
  ).toBe("fail");
});

test("managed servers require live checks and fenced transactions", () => {
  const api = "createSyncEngine";
  const ready =
    "{sessionKey(){},authorizeSession(){},durableMutations:{scope(){},run(){},fence(){}}}";
  expect(check(api, ready)).toBe("fail");
  expect(check(api, ready, undefined, "4.8.0")).toBe("skip");
  for (const part of ["sessionKey(){},", "authorizeSession(){},", "fence(){}"])
    expect(check(api, ready.replace(part, ""), undefined, "4.8.0")).toBe(
      "fail",
    );
  expect(
    check(api, "{sessionKey(){},authorizeSession(){}}", undefined, "4.8.0"),
  ).toBe("warn");
  expect(
    check(
      "createPostgresSessionFence",
      "{query(){}}",
      "@absolutejs/sync/postgres",
      "4.8.0",
    ),
  ).toBe("fail");
});
test("managed documents require locked storage, authorization, and protected editors", () => {
  const client = "@absolutejs/sync/client";
  const engine = "@absolutejs/sync/engine";
  const config =
    '{collection:"notes",adapter,store:{read(){},lock(){},save(){}},authorize(){},tenant(){},verifyText(){}}';
  expect(check("defineDocument", config, engine, "4.9.0")).toBe("skip");
  for (const key of ["lock(){},", "tenant(){},", "verifyText(){}"])
    expect(
      check("defineDocument", config.replace(key, ""), engine, "4.9.0"),
    ).toBe("fail");
  expect(
    check("createCollaborativeText", "{synthetic:true}", client, "4.9.0"),
  ).toBe("fail");
  expect(
    check(
      "createCollaborativeText",
      '{field:"body",id:"1",collection:"notes",session,onStorageError(){}}',
      client,
      "4.9.0",
    ),
  ).toBe("skip");
  expect(
    check("createSyncEngine", "{syntheticCollaboration:true}", engine, "4.9.0"),
  ).toBe("fail");
});

test("live journals require scoped access, durable checkpoints and bounded polling", () => {
  const engine = "@absolutejs/sync/engine";
  const run = (args: string) =>
    check("createSyncEngine", args, engine, "4.10.0");
  for (const args of [
    "{syntheticCluster:true}",
    "{journal}",
    "{journal,sessionKey(){},authorizeSession(){},journalTenant(){},journalPollMs:30001}",
  ])
    expect(run(args)).toBe("fail");
  expect(
    run(
      "{journal,sessionKey(){},authorizeSession(){},journalTenant(){},durableMutations}",
    ),
  ).toBe("skip");
  expect(
    check(
      "createJournalConsumer",
      "journal,{consumer:'c',account:'a',configuration:'v',store:{durable:false},authorize(){},verifyReview(){}}",
      engine,
      "4.10.0",
    ),
  ).toBe("fail");
  expect(
    check(
      "createPostgresChangeJournal",
      "db,{tenant:'t',stream:'s',codec:{seal(){}}}",
      "@absolutejs/sync/postgres",
      "4.10.0",
    ),
  ).toBe("fail");
});

test("CDC rejects legacy row feeds and verifies revision, schema and wakeup requirements", () => {
  const run = (api: string, args: string, adapter = "engine") =>
    check(api, args, "@absolutejs/sync/" + adapter, "4.11.0");
  for (const [api, sub] of [
    ["postgresChangeSource", "postgres"],
    ["mysqlBinlogChangeSource", "mysql"],
    ["sqliteChangelogSchema", "sqlite"],
    ["syncCdc", "engine"],
  ] as const)
    expect(run(api, "{}", sub)).toBe("fail");
  expect(
    run("createCdcHandler", "{resolve(){},recheck(){},intervalMs:30001}"),
  ).toBe("fail");
  expect(run("createCdcHandler", "{resolve(){},recheck(){}}")).toBe("skip");
  expect(
    run(
      "createTransactionalCdc",
      "{journal,schemaRevision:'v1',keys:{},verifySchema(){}}",
    ),
  ).toBe("skip");
  expect(
    run(
      "createTableRevisionSource",
      "{scope,read(){},tables:['t'],store,authorize(){},verifyReview(){}}",
    ),
  ).toBe("skip");
  expect(run("createSyncEngine", "{revisions}")).toBe("fail");
});
