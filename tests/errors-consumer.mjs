import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--errors",
  {
    "@absolutejs/errors": process.env.ERRORS_SPEC ?? "0.14.4",
    "@absolutejs/health": "0.7.0",
    effect: "3.22.0",
    elysia: "2.0.0-rc.0",
    "@jridgewell/trace-mapping": "0.3.31",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "errors.mjs"),
      `
import assert from "node:assert/strict";
import {Effect,Option} from "effect";
import {createMemoryIssueStore,createErrorTracker} from "@absolutejs/errors";
import {createInMemoryEventBuffer,createRecentIdSet,createDrainer,createIngestEndpoint} from "@absolutejs/errors/ingest";
import {browserReportsEnvelope} from "@absolutejs/errors/reporting";
import {errorsPlugin} from "@absolutejs/errors/elysia";
import {createErrorsHealthChecks} from "@absolutejs/errors/health";
import {redactTelemetryValue} from "@absolutejs/errors/redact";
import {cachedSourceMapResolver,symbolicate} from "@absolutejs/errors/symbolicate";
const exec=Effect.runPromise;
assert.throws(()=>createErrorTracker({maxRecent:-1}),RangeError);
assert.throws(()=>createMemoryIssueStore({maxEventsPerIssue:-1}),RangeError);
assert.throws(()=>createInMemoryEventBuffer({maxGroups:Infinity}),RangeError);
assert.equal(redactTelemetryValue({url:"https://user:private@example.test/a?q=1#x"}).url,"https://example.test/a");
const ids=createRecentIdSet({maxIds:1});
assert.equal(ids.seen("a"),false);
assert.equal(ids.seen("a"),true);
const store=createMemoryIssueStore({maxEventsPerIssue:1});
const event={name:"Error",level:"error",message:"fixture"};
for(const [project,fingerprint,at] of [["team foo","bar",3],["team","foo bar",2],["team","foo bar",1]])await exec(store.record({...event,project,fingerprint,at}));
assert.equal((await exec(store.listIssues())).length,2);
assert.equal((await exec(store.getIssue("team","foo bar"))).value.firstSeen,1);
assert.equal((await exec(store.listEvents("team","foo bar"))).length,1);
let alerts=0;
const tracker=createErrorTracker({store,project:"app",maxRecent:1,onIssue:()=>alerts++});
const capture=()=>exec(tracker.capture(new Error("fixture")));
const first=await capture();
await exec(store.setState("app",first.fingerprint,"resolved"));
await capture();
assert.equal(alerts,2);
assert.equal(tracker.recentErrors().length,1);
assert.equal(tracker.metrics().captured,2);
tracker.clearRecent();
assert.equal(tracker.recentErrors().length,0);
const buffer=createInMemoryEventBuffer();
const endpoint=createIngestEndpoint({buffer});
for(const [project,id] of [["team:web","a"],["team","web:a"]]){
 const body={project,v:1,events:[{...event,id}]};
 assert.equal((await exec(endpoint.ingest({body}))).accepted,1);
 assert.equal((await exec(endpoint.ingest({body}))).duplicates,1);
}
const drainer=createDrainer({buffer,store,intervalMs:60000});
try{assert.equal((await exec(drainer.flush())).occurrences,2)}finally{await drainer.stop()}
assert.equal(buffer.stats().groups,0);
// 0.14.2 predates the separate record-only drainer patch.
const installed=await Bun.file("node_modules/@absolutejs/errors/package.json").json();
if(installed.version!=="0.14.2"){
 const backing=createMemoryIssueStore();
 let transitions=0;
 const fallback=createDrainer({buffer,store:{record:backing.record},intervalMs:60000,onIssue:()=>transitions++});
 for(let at=0;at<3;at++)buffer.push({...event,project:"fixture",fingerprint:"same",at});
 await fallback.stop();
 assert.equal((await exec(backing.listIssues()))[0].timesSeen,3);
 assert.equal(transitions,1);
}
assert.equal(browserReportsEnvelope([{type:"crash",url:"https://app.test/a",body:{}}],{project:"web"}).events.length,1);
assert.throws(()=>errorsPlugin({}),/requires/);
assert.ok(errorsPlugin({tracker}));
assert.ok(createErrorsHealthChecks().length>0);
let reads=0;
const resolve=cachedSourceMapResolver(()=>{reads++;return Effect.succeed(Option.none())},{max:1});
await exec(resolve("bundle.js"));await exec(resolve("bundle.js"));assert.equal(reads,1);
assert.ok(await exec(symbolicate("Error: fixture",resolve)));
`,
    );
    run(root, ["errors.mjs"]);
  },
);
console.log(
  "Errors retention, grouping, retries, reporting, redaction, drainer and source maps passed",
);
