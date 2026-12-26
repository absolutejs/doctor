import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
import coverage from "../docs/coverage.json" with { type: "json" };

// These are inert source excerpts. Only the check for the named factory is
// asserted, since this fixture deliberately omits unrelated runtime peers.
const cases = [
  [
    "audit-postgres",
    "createPostgresAuditSink",
    "{sql:tag,table:'events'}",
    "{sql:tag,table:'bad.table'}",
    "skip",
  ],
  [
    "audit-s3",
    "createS3AuditSink",
    "{put(){},flushIntervalMs:0}",
    "{put(){},maxBatchBytes:0}",
  ],
  [
    "chat-slack",
    "createSlackChatAdapter",
    "{resolver:{mode:'durable',resolveCredential(){},getAccessToken(){}}}",
    "{resolver:{mode:'synthetic'}}",
  ],
  ["commerce-machines", "createMachineRegistry", "{owned:[]}", "{owned:[42]}"],
  [
    "crm",
    "createPostgresCRMSyncQueue",
    "{query(){},defaultMaxAttempts:3}",
    "{query(){},jobsTable:'same',changesTable:'same'}",
  ],
  [
    "dataset-sec-edgar",
    "secEdgarSource",
    "{userAgent:'PRIVATE_MARKER',timeoutMs:1000}",
    "{maxFilings:0}",
  ],
  ["documents", "createPagedPDFExtractor", "{trust:'local'}", "{}", "warn"],
  [
    "errors-postgres",
    "createDrizzleIssueStore",
    "{db:connection}",
    "{db:null}",
    "skip",
  ],
  [
    "esign",
    "linkedESignProvider",
    "resolver,{ownerRef:'owner',provider:'p'},factory",
    "resolver,{},factory",
    "skip",
  ],
  [
    "git/github-app-user",
    "createGitHubAppUserClient",
    "{credentials:{mode:'durable',resolveCredential(){},getAccessToken(){}}}",
    "{credentials:{mode:'synthetic'}}",
  ],
  [
    "meeting",
    "createBufferMeetingSourceFactory",
    "{pcm:bytes,format:{sampleRateHz:16000}}",
    "{pcm:bytes,format:{sampleRateHz:0}}",
    "skip",
  ],
  [
    "meeting-discord",
    "createDiscordMeetingSourceFactory",
    "{token:'PRIVATE_MARKER',guildId:'guild'}",
    "{guildId:'guild'}",
  ],
  [
    "meeting-recall",
    "createRecallMeetingSourceFactory",
    "{apiKey:'PRIVATE_MARKER',websocketUrl:'wss://example.org'}",
    "{apiKey:'PRIVATE_MARKER'}",
  ],
  ["onchain", "localAdapter", "{file:'ledger'}", "{file:''}", "warn"],
  ["onchain-base", "baseAdapter", "{}", "{rpcUrl:''}", "warn"],
  [
    "queue-postgres/neon",
    "createNeonJobStore",
    "{jobs:definitions,pool:pool}",
    "{jobs:definitions}",
    "skip",
  ],
  [
    "queue-redis",
    "createRedisJobStore",
    "{client:redis}",
    "{client:false}",
    "skip",
  ],
  [
    "rag-pinecone",
    "createPineconeStore",
    "{client:index,vector:{provider:'pinecone',dimensions:512}}",
    "{client:index,vector:{provider:'pinecone',dimensions:0}}",
    "skip",
  ],
  [
    "rag-postgres",
    "createPostgresRAGStore",
    "{dimensions:512,indexType:'hnsw'}",
    "{indexType:'unsupported'}",
  ],
  ["rag-sqlite", "createSQLiteRAGStore", "{dimensions:512}", "{dimensions:-1}"],
  ["rules", "createMemoryRuleStore", "[]", "{}", "warn"],
  [
    "secure-messaging-store-conformance",
    "runSecureMessagingStoreConformance",
    "{createStore(){}}",
    "{}",
  ],
  ["sync-expo", "createExpoSyncLocalStore", "{protection:codec}", "{}", "skip"],
  ["sync-pack-utils", "postgresScopedStore", "{transaction(){}}", "{}"],
  [
    "sync-pubsub",
    "createPubSubReaction",
    "{subscription:sub,process(){}}",
    "{subscription:sub}",
    "skip",
  ],
  [
    "vulnerabilities-postgres",
    "createPostgresVulnerabilityStore",
    "{sql:tag}",
    "{sql:null}",
    "skip",
  ],
  [
    "vulnerabilities-worker",
    "createVulnerabilityIntelligenceWorker",
    "{workerId:'w',adapters:a,history:h,leases:l,stores:s}",
    "{workerId:'w',adapters:a,history:h,leases:l,stores:s,tickMs:0}",
    "skip",
  ],
];
const names = cases.map(([path]) => "@absolutejs/" + path.split("/")[0]);
const jsc = "@absolutejs/isolated-jsc";
const pins = Object.fromEntries(
  [...names, jsc].map((name) => [
    name,
    coverage.find((row) => row.name === name).version,
  ]),
);
withConsumer("--audit-s3", pins, ({ root, run }) => {
  const source = cases
    .map(
      ([path, api, good, bad], i) =>
        `import {${api} as f${i}} from "@absolutejs/${path}"; f${i}(${good}); f${i}(${bad});`,
    )
    .join("\n");
  writeFileSync(
    join(root, "app.ts"),
    source + '\nthrow Error("NEVER_EXECUTE");',
  );
  const output = run(root, [
    "-e",
    `
 import {runDiagnostics} from "@absolutejs/doctor";
 const options={packages:${JSON.stringify(names)},production:true,envKeys:[]};
 const report=async o=>(await runDiagnostics(o)).checks;
 const source=[];
 for(let i=0;i<options.packages.length;i+=8){
   const checks=await report({...options,packages:options.packages.slice(i,i+8)});
   source.push(...checks.filter(c=>c.source?.api && c.source.kind==="factory"));
 }
 const metadata=await report({...options,metadataOnly:true,production:false});
 const native=await report({packages:["${jsc}"]});
 const unrelated=await report({packages:["@absolutejs/doctor"]});
 console.log(JSON.stringify({source,native,leaked:[...metadata,...unrelated].some(c=>c.source||c.id.endsWith("/provider/backend"))}));
 `,
  ]);
  assert(!output.includes("PRIVATE_MARKER"));
  const { source: checks, native, leaked } = JSON.parse(output);
  assert.equal(leaked, false);
  for (const [i, [, api, , , status = "ok"]] of cases.entries()) {
    const found = checks.filter(
      (c) => c.package === names[i] && c.label === api,
    );
    assert.deepEqual(
      found.map((c) => c.status),
      [status, "fail"],
      api + " " + JSON.stringify(found.map((c) => c.detail)),
    );
  }
  assert(
    native.some(
      (c) =>
        c.id === jsc + "/provider/backend" && ["ok", "warn"].includes(c.status),
    ),
  );
  console.log(
    "Verified",
    cases.length,
    "adapter pairs and the isolated JSC provider",
  );
});
