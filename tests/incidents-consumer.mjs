import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--incidents",
  {
    elysia: "2.0.0-rc.0",
    "@absolutejs/incidents": process.env.INCIDENTS_SPEC ?? "0.2.0",
  },
  ({ root, check, run }) => {
    const prefix = `import {createIncidentDeliveryWorker as worker,createIncidentState as state,createPostgresIncidentDeliveryStore as postgres,createPostgresTransactionRunner as runner} from "@absolutejs/incidents";
const scope={tenant:"PRIVATE_MARKER",key:"latency"};
const options={tenant:"PRIVATE_MARKER",provider:{id:"pager",keyRetention:"indefinite",deliver:async()=>{}},store:{contract:2,claim:async()=>[],complete:async()=>{},fail:async()=>{},suppress:async()=>{},pageStatus:async()=>"none"},loadIncident:async()=>state({tenant:"org",key:"x",escalateAfterMs:[]})};`;
    const broken =
      prefix +
      `
worker({deliver:()=>{},store:{}});
worker({...options,provider:{id:"pager",keyRetention:"24h",deliver:()=>{}}});
worker({...options,leaseMs:0});
worker({...options,store:{contract:1}});
state({...scope,escalateAfterMs:[1,1]});
postgres({});
runner({connect:false});`;
    const rows = check(broken, ["--incidents"], 1);
    assert.equal(
      rows.filter((r) => r.status === "fail").length,
      7,
      JSON.stringify(rows),
    );
    assert(rows.some((r) => r.detail.includes("indefinite")));
    assert(
      !check(broken, ["--incidents", "--metadata-only"]).some((r) =>
        r.detail.includes("indefinite"),
      ),
    );
    const good = check(
      prefix +
        `worker(options);worker(dynamicOptions);state({tenant:"org",key:"x",escalateAfterMs:[1,2]});`,
    );
    assert.equal(
      good.filter((r) => r.detail.includes("Static Incidents")).length,
      3,
      JSON.stringify(good),
    );
    assert(
      good.some(
        (r) => r.status === "skip" && r.detail.includes("Dynamic Incidents"),
      ),
    );
    check(
      "function createIncidentDeliveryWorker(){};createIncidentDeliveryWorker()",
    );
    run(root, [
      "-e",
      prefix +
        `const w=worker(options);await w.runOnce();if(w.metrics().runs!==1)throw Error();await w.dispose();`,
    ]);
    console.log("Incidents provider and installed worker passed");
  },
);
