import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--metering",
  {
    "bun-types": "1.3.14",
    "@absolutejs/metering": process.env.METERING_SPEC ?? "0.10.3",
    elysia: "2.0.0-rc.0",
  },
  ({ check, run, root }) => {
    const setup = `import {Database} from "bun:sqlite";import {createMeter,createSqliteMeterLedger} from "@absolutejs/metering";
const m=createMeter({ledger:createSqliteMeterLedger(new Database("ledger.db"))});
const event={type:"handler",source:"host",tenant:"team",eventId:"id",cpuMs:1,durationMs:1,ok:true,at:1};`;
    const flags = ["--metering", "--production"];
    assert(
      check(setup, flags).some(
        (c) => c.source?.api === "createMeter" && c.status === "ok",
      ),
    );
    assert(
      check(
        setup +
          'import {createWorkloadMeterReporter} from "@absolutejs/metering/reporter";createWorkloadMeterReporter({token:"PRIVATE_MARKER"})',
        flags,
        1,
      ).some(
        (c) =>
          c.source?.api === "createWorkloadMeterReporter" &&
          c.status === "fail",
      ),
    );
    run(root, [
      "-e",
      setup +
        'await m.record(event);await m.seal("team",{start:0,end:2});await m.dispose()',
    ]);
    run(root, [
      "-e",
      setup +
        `import assert from "node:assert/strict";
assert.equal((await m.record(event)).status,"duplicate");
assert.equal((await m.record({...event,eventId:"late"})).issue,"late");
assert.equal((await m.seal("team",{start:0,end:2})).usage.requests,1);
await m.dispose()`,
    ]);
    run(root, [
      "-e",
      setup +
        `
import assert from "node:assert/strict";
import {Elysia} from "elysia";
import {workloadMeterElysia} from "@absolutejs/metering/elysia";
import {createWorkloadMeterReporter} from "@absolutejs/metering/reporter";
const bodies=[];
const r=createWorkloadMeterReporter({
 ledger:createSqliteMeterLedger(new Database("reporter.db")),
 sourceId:"source",tenant:"team",token:"fixture",endpoint:"https://collector.test/events",
 durableIdempotency:true,flushIntervalMs:60000,
 fetch:async(_,init)=>{
 assert.equal(init.redirect,"error");
 bodies.push(init.body);
 return Response.json({source_id:bodies.length===1?"wrong":"source",acknowledgedRequestCursor:1});
 }
});
const written=Promise.withResolvers();
const app=new Elysia().use(workloadMeterElysia({reporter:{...r,record:async e=>{
 const seq=await r.record(e);
 written.resolve(seq);
 return seq;
}}})).get("/items/:id",()=>new Response("down",{status:503}));
const response=await app.handle(new Request("http://localhost/items/private?token=secret"));
assert.equal(response.status,503);
assert.equal(await written.promise,1);
await assert.rejects(r.flush(),/acknowledgement/);
await r.flush();
assert.equal(bodies.length,2);
assert.equal(bodies[0],bodies[1]);
assert(!bodies[0].includes("private")&&!bodies[0].includes("secret"));
const [reported]=JSON.parse(bodies[0]).events;
assert.equal(reported.status_code,503);
assert.equal(reported.ok,false);
await r.dispose();
await m.dispose();`,
    ]);
    console.log(
      "Installed Metering restart, sealed usage, Elysia status, acknowledgement replay and Doctor checks passed",
    );
  },
);
