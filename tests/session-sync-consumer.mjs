import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { join } from "node:path";
const packages = {
  postgres: "3.4.9",
  elysia: "2.0.0-rc.1",
  "@absolutejs/health": "0.7.0",
  "@absolutejs/queue": "0.16.2",
  "@absolutejs/devices": "0.7.2",
  "@absolutejs/devices-capacitor": "0.8.2",
  "@capacitor/core": "8.5.0",
  "@capacitor-community/sqlite": "8.1.1",
  "expo-background-task": "57.0.14",
  "expo-crypto": "57.0.2",
  "expo-network": "57.0.1",
  "expo-secure-store": "57.0.2",
  "expo-sqlite": "57.0.2",
  "expo-task-manager": "57.0.14",
  "react-native": "0.86.3",
};
for (const [name, v] of Object.entries({
  sync: "4.11.0",
  "sync-bus-pg": "0.4.0",
  "sync-bus-redis": "0.3.0",
  "sync-expo": "0.1.0",
  "sync-capacitor": "0.10.0",
})) {
  packages["@absolutejs/" + name] = process.env.SYNC_PACKS
    ? "file:" + join(process.env.SYNC_PACKS, name + ".tgz")
    : v;
}
withConsumer("--sync", packages, ({ run, check, root }) => {
  for (const [from, api, args, detail] of [
    ["sync/engine", "createCdcHandler", "{resolve(){}}", "recheck"],
    [
      "sync/engine",
      "createTransactionalCdc",
      "{journal,keys:{}}",
      "verifySchema",
    ],
    [
      "sync/postgres",
      "createPostgresTableRevisionSource",
      "{read(){},reconcileMs:false}",
      "journalPollMs",
    ],
    [
      "sync/mysql",
      "createMysqlChangeJournal",
      "db,{tenant:'t',stream:'s',codec:{seal(){}}}",
      "codec.open",
    ],
    ["sync/sqlite", "sqliteChangelogSchema", "{}", "Legacy"],
    [
      "sync-bus-pg",
      "createPostgresClusterBus",
      "{sql,syntheticCluster:true}",
      "Synthetic",
    ],
    [
      "sync-bus-redis",
      "createRedisClusterBus",
      "{publisher,subscriber,syntheticCluster:true}",
      "Synthetic",
    ],
    [
      "sync/platform",
      "createPlatformSyncRuntime",
      "{clusterBus:bus,engineOptions:{}}",
      "journal",
    ],
    [
      "sync/engine",
      "createSyncEngine",
      "{journal,sessionKey(){},authorizeSession(){}}",
      "journalTenant",
    ],
    [
      "sync/engine",
      "createJournalConsumer",
      "journal,{consumer:'c',account:'a',configuration:'v',store,authorize(){}}",
      "verifyReview",
    ],
    [
      "sync/postgres",
      "createPostgresChangeJournal",
      "db,{tenant:'t',stream:'s',codec:{seal(){}}}",
      "codec.open",
    ],
    [
      "sync/client",
      "createCollaborativeText",
      '{field:"body",id:"x",collection:"notes"}',
      "session",
    ],
    [
      "sync/engine",
      "defineDocument",
      '{collection:"notes",store:{read(){},save(){}}}',
      "lock",
    ],
    [
      "sync/client",
      "openSyncSession",
      '{identity:{actor:"PRIVATE_MARKER"}}',
      "permissionRevision",
    ],
    [
      "sync/client",
      "createSyncClient",
      "{durable:{store,namespace}}",
      "session",
    ],
    ["sync/client/headless", "runHeadlessSync", "{store,namespace}", "session"],
    [
      "sync/engine",
      "createSyncEngine",
      "{sessionKey(){},authorizeSession(){},durableMutations:{run(){},scope(){}}}",
      "durableMutations.fence",
    ],
    ["sync/client", "syncStore", "{storage:{}}", "legacy"],
    [
      "sync/client",
      "quarantineSyncNamespace",
      "{review:{stopped:false}}",
      "stopped",
    ],
    [
      "sync/engine",
      "createSyncEngine",
      "{sessionKey:()=>id}",
      "authorizeSession",
    ],
    [
      "sync-expo/bridge",
      "createExpoManagedSyncBridge",
      '{origin:"http://example.org"}',
      "HTTPS",
    ],
    [
      "sync-capacitor/server",
      "createNativeSyncBroker",
      '{origin:"http://example.org"}',
      "HTTPS",
    ],
    ["sync-expo", "createExpoSyncLocalStore", "{}", "protected"],
    ["sync-capacitor", "createCapacitorSyncLocalStore", "{}", "protected"],
  ]) {
    const pkg = "@absolutejs/" + from.split("/")[0];
    const checks = check(
      "import {" +
        api +
        "} from '@absolutejs/" +
        from +
        "';" +
        api +
        "(" +
        args +
        ")",
      ["--package", pkg, "--production"],
      1,
    );
    assert(
      checks.some(
        (c) =>
          c.label === api && c.status === "fail" && c.detail.includes(detail),
      ),
      JSON.stringify(checks).slice(-1000),
    );
  }
  const cluster = check(
    "import {createSyncEngine} from '@absolutejs/sync/engine'; const e=createSyncEngine({});e.connectCluster(bus)",
    ["--sync", "--production"],
    1,
  );
  assert(
    cluster.some((c) => c.status === "fail" && c.detail.includes("journal")),
    JSON.stringify(cluster).slice(-800),
  );
  run(root, [
    "-e",
    `import {openSyncSession,createMemorySyncLocalStore} from '@absolutejs/sync/client'
 import {runHeadlessSync} from '@absolutejs/sync/client/headless'
 const s=await openSyncSession({synthetic:true,identity:{tenant:"t",actor:"a",account:"c",permissionRevision:"1",sessionId:"s"},namespace:"ns",store:createMemorySyncLocalStore(),signal:new AbortController().signal,verify:()=>true,readUntil:Date.now()+60000})
 await s.logout()
 let failed=false
 try{await runHeadlessSync({store:s.store,namespace:"ns",session:s,endpoint:"offline"})}catch{failed=true}
 if(!failed)throw Error("accepted a closed session")`,
  ]);
});
console.log("Managed Sync installed checks passed");
