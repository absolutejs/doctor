import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--observability",
  {
    elysia: "2.0.0-rc.1",
    rrweb: "2.1.1",
    effect: "3.22.0",
    "@absolutejs/health": "0.7.0",
    "@jridgewell/trace-mapping": "0.3.31",
    "@absolutejs/observability":
      process.env.OBSERVABILITY_SPEC ?? process.env.OBS_SPEC ?? "0.10.3",
    "@absolutejs/replay": "0.5.0",
    "@absolutejs/beacon": "0.7.0-beta.46",
    "@absolutejs/diagnostics": "0.6.2",
    "@absolutejs/errors": "0.12.4",
    "@absolutejs/metrics": process.env.METRICS_SPEC ?? "0.8.0",
    "@absolutejs/telemetry": process.env.TELEMETRY_SPEC ?? "0.5.0",
  },
  ({ check, run, root }) => {
    const id = "6756f6d7-8e09-4ef9-b445-ed07092748ac";
    const prefix = `
import {createManagedObservability as browser} from "@absolutejs/observability";
import {createManagedObservabilityRelay as relay,createManagedObservabilityRelayFromEnv as fromEnv} from "@absolutejs/observability/elysia";
import {createRecorder,createReplayController} from "@absolutejs/replay/recorder";
import {createBeacon} from "@absolutejs/beacon";
import {diagnosticsPlugin} from "@absolutejs/diagnostics/elysia";
import {createBrowserDiagnostics} from "@absolutejs/diagnostics/browser";
import {errorsPlugin} from "@absolutejs/errors/elysia";
import {createMetricsRegistry,metricsPlugin} from "@absolutejs/metrics";
import {createOtlpTracerProvider} from "@absolutejs/telemetry/otlp-http";
`;
    const scan = (
      body,
      exit = 0,
      flags = ["--observability", "--production"],
    ) => check(prefix + body, flags, exit).filter((c) => c.source);
    const good = `browser({project:"${id}"});relay({project:"${id}",token:"PRIVATE_MARKER",endpoint:"https://example.invalid"})`;
    assert(
      scan(good).some(
        (c) =>
          c.source.api === "createManagedObservability" && c.status === "ok",
      ),
    );
    assert(
      scan(good.replace(id, "874e7e96-fd31-4182-af85-534661c9ba6d"), 1).some(
        (c) => c.label === "Managed relay" && c.status === "fail",
      ),
    );
    assert(
      scan("fromEnv()", 1).some((c) =>
        c.detail.includes("ABSOLUTE_OBSERVABILITY_TOKEN"),
      ),
    );
    assert(scan("browser(opts)").some((c) => c.status === "skip"));
    const broken = `
createBeacon({project:'x',sampleRate:1.5,redact:false});
createRecorder({project:'x',upload:12});
createReplayController({project:'x',endpoint:'/ingest',recorder:{maskAllInputs:false}});
diagnosticsPlugin({});createBrowserDiagnostics({project:"x",maxBytes:-1});
errorsPlugin({ingest:{}});
const registry=createMetricsRegistry();registry.register('bad',false);
metricsPlugin({registry,computeDashboard:true});
createOtlpTracerProvider({endpoint:"ftp://invalid",serviceName:'',sampleRatio:-1});`;
    const flags = [
      "--beacon",
      "--replay",
      "--diagnostics",
      "--errors",
      "--metrics",
      "--telemetry",
      "--production",
    ];
    const checks = ["--metrics", "--telemetry", "--production"];
    const ready =
      'const registry=createMetricsRegistry({maxBytes:65536,maxSamples:12});metricsPlugin({registry,authorize:()=>true});createOtlpTracerProvider({endpoint:"https://collector.invalid/v1/traces",serviceName:"app"});';
    const valid = scan(ready, 0, checks);
    for (const name of [
      "metricsPlugin",
      "createMetricsRegistry",
      "createOtlpTracerProvider",
    ])
      assert(
        valid.some((c) => c.source.api === name && c.status === "ok"),
        JSON.stringify(valid),
      );
    const unsafe = scan(
      'const registry=createMetricsRegistry({maxBytes:0});metricsPlugin({registry});createOtlpTracerProvider({endpoint:"http://PRIVATE_MARKER.test",serviceName:"app"});',
      1,
      checks,
    );
    for (const name of [
      "metricsPlugin",
      "createMetricsRegistry",
      "createOtlpTracerProvider",
    ])
      assert(
        unsafe.some((c) => c.source.api === name && c.status === "fail"),
        JSON.stringify(unsafe),
      );
    assert(
      !scan(ready, 0, ["--metrics", "--telemetry", "--metadata-only"]).length,
    );
    const bad = scan(broken, 1, flags);
    for (const name of [
      "createBeacon",
      "createRecorder",
      "createReplayController",
      "diagnosticsPlugin",
      "createBrowserDiagnostics",
      "errorsPlugin",
      "createMetricsRegistry.register",
      "metricsPlugin",
      "createOtlpTracerProvider",
    ])
      assert(
        bad.some((c) => c.status === "fail" && c.source.api === name),
        name +
          JSON.stringify(bad.map((c) => [c.source.api, c.status, c.detail])),
      );
    assert(
      !scan(good + broken, 0, ["--observability", "--metadata-only"]).length,
    );
    assert(
      !scan(good + broken).some((c) => c.package === "@absolutejs/metrics"),
    );
    if (!process.env.OBS_SPEC || process.env.OBSERVABILITY_SPEC) {
      run(root, [
        "-e",
        `
import assert from "node:assert/strict";
import {createManagedObservability} from "@absolutejs/observability";
import {createManagedObservabilityRelay} from "@absolutejs/observability/elysia";
const project="${id}";
const relay=createManagedObservabilityRelay({project,token:"fixture",endpoint:"https://sink.test/",fetch:async(url,init)=>{
 assert.equal(String(url),"https://sink.test/config");
 assert.equal(new Headers(init.headers).get("authorization"),"Bearer fixture");
 assert.equal(init.redirect,"error");
 return Response.json({maskAllText:true});
}});
const result=await relay.handle(new Request("http://app.test/api/observability/config"));
assert.deepEqual(await result.json(),{maskAllText:true});
for(const success of [true,false]){
 const pending=Promise.withResolvers();
 const original=globalThis.fetch;
 globalThis.fetch=()=>pending.promise;
 try{
 const obs=createManagedObservability({project,signals:false,vitals:false,support:false});
 const closing=obs.close();
 pending.resolve(success?Response.json({replay:true}):new Response(null,{status:503}));
 assert.deepEqual(await obs.settings,success?{replay:true}:null);
 await closing;
 assert.equal(obs.replay,undefined);
 assert.equal(await obs.flushReplay(),null);
 }finally{globalThis.fetch=original}
}
`,
      ]);
    }
    console.log(
      "Published observability contracts verified across seven packages",
    );
  },
);
