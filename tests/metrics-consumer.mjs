import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--metrics",
  {
    "@absolutejs/metrics": process.env.METRICS_SPEC ?? "0.8.4",
    "@absolutejs/health": "0.7.0",
    elysia: "2.0.0-beta.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "metrics.mjs"),
      `
import assert from "node:assert/strict";
import {Elysia} from "elysia";
import {createMetricsRegistry,gauge,histogram,metricsPlugin,renderPrometheus} from "@absolutejs/metrics";
import {runtimeCollector} from "@absolutejs/metrics/runtime";
import {createMetricsHealthChecks} from "@absolutejs/metrics/health";
const rows=histogram("duration",{sum:1,count:1,buckets:[{le:1,count:1}]});
for(const suffix of ["sum","count","bucket"]){
 const collision=gauge("duration_"+suffix,2,{labels:{other:"fixture"}});
 for(const input of [[collision,...rows],[...rows,collision]])assert.throws(()=>renderPrometheus(input),/Conflicting metric family/);
}
assert.match(renderPrometheus(rows),/duration_count 1/);
const registry=createMetricsRegistry({maxSources:2,timeoutMs:15});
let calls=0,allow=false;
registry.register("ok",()=>{calls++;return rows});
const slow=Promise.withResolvers();
registry.register("slow",()=>slow.promise);
assert.throws(()=>registry.register("extra",()=>[]));
const app=new Elysia().use(await metricsPlugin({registry,authorize:()=>allow}));
const scrape=()=>app.handle(new Request("http://localhost/metrics"));
const refused=await scrape();
assert.equal(refused.status,401);
assert.equal(calls,0);
allow=true;
const response=await scrape();
assert.equal(response.status,200);
const text=await response.text();
assert(text.includes('abs_metrics_source_up{source="slow"} 0'));
assert(text.includes("duration_count 1"));
registry.unregister("slow");
slow.resolve([]);
await Bun.sleep(0);
registry.register("runtime",runtimeCollector(()=>({running:3})));
assert((await registry.collect()).some(x=>x.value===3));
assert(createMetricsHealthChecks().length>0);
`,
    );
    run(root, ["metrics.mjs"]);
  },
);
console.log(
  "Metrics family ownership, registry limits, guarded Elysia scrapes, timeout and runtime collector passed",
);
