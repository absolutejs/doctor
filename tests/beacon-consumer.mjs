import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";

withConsumer(
  "--observability",
  { "@absolutejs/beacon": process.env.BEACON_SPEC ?? "0.7.0-beta.72" },
  ({ check, run, root }) => {
    const scan = (options, exit = 0) =>
      check(
        'import {initBeacon} from "@absolutejs/beacon";initBeacon({project:"web",' +
          options +
          "})",
        ["--package", "@absolutejs/beacon", "--production"],
        exit,
      ).filter((c) => c.id.startsWith("@absolutejs/beacon/provider/"));
    assert.equal(scan("maxBreadcrumbs:0")[0].status, "ok");
    assert.equal(
      scan('releaseProbe:{endpoint:"/version"}', 1)[0].status,
      "fail",
    );
    assert.equal(scan('redact:false,key:"PRIVATE_MARKER"')[0].status, "warn");
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {createBeacon,redactBeaconEvent} from "@absolutejs/beacon";
 import {createOutbox,createMemoryOutboxStore} from "@absolutejs/beacon/outbox";
 import {createNoisePolicy} from "@absolutejs/beacon/policy";
 const event=redactBeaconEvent({name:"test",message:"test",extra:{password:"PRIVATE_MARKER"}});
 assert(!JSON.stringify(event).includes("PRIVATE_MARKER"));
 assert.equal(createNoisePolicy({rules:[e=>e.name==="test"]})(event),true);
 let attempts=0,now=0;
 const store=createMemoryOutboxStore();
 const box=createOutbox({store,send:async r=>++attempts===1?"wrong":r.id,random:()=>0.5,now:()=>now,maxItems:1,maxBytes:256,maxRecordBytes:256,maxAgeMs:2000});
 await assert.rejects(box.enqueue("é".repeat(128),"oversize"));
 await box.enqueue("old","first");
 await box.enqueue(event,"second");
 assert.equal(box.stats().dropped,1);
 await box.flush();
 assert.equal(box.stats().failedAttempts,1);
 assert.equal((await store.list())[0].id,"second");
 await box.flush();
 assert.equal(attempts,1);
 now=1000;
 await box.flush();
 assert.equal(box.stats().acknowledged,1);
 assert.equal(box.stats().pending,0);
 await box.enqueue("expired","third");
 now+=2001;
 await box.flush();
 assert.equal(box.stats().expired,1);
 assert.equal(attempts,2);
 const sdk=createBeacon({project:"ssr",transport:()=>{throw Error("SSR sent telemetry")}});
 sdk.captureMessage("noop");
 await sdk.close();
 `,
    ]);
  },
);
console.log("Beacon CLI, redaction, policy and outbox checks passed");
