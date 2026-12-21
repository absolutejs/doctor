import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createOtlpTracerProvider } from "@absolutejs/telemetry/otlp-http";
import { createMetricsRegistry, gauge } from "@absolutejs/metrics";
import { createRuntime } from "@absolutejs/runtime";
import { createHibernatingIsolatePool } from "@absolutejs/isolated-jsc";
import { createRouter } from "@absolutejs/router";
import { createDispatcher, memoryEmailAdapter } from "@absolutejs/dispatch";
import { createSecretBroker, inMemoryAdapter } from "@absolutejs/secrets";
import { createSyncEngine, defineMutation } from "@absolutejs/sync/engine";
import {
  createInMemoryJobStore,
  createJobRegistry,
  createQueueWorker,
  defineJobs,
} from "@absolutejs/queue";
import { rateLimit } from "@absolutejs/rate-limit/elysia";
import { fixedWindow } from "@absolutejs/rate-limit/core";
import { Elysia } from "elysia";
import { Type } from "typebox";
const names = new Set();
const tracerProvider = createOtlpTracerProvider({
  endpoint: "https://collector.invalid/v1/traces",
  serviceName: "test",
  fetch: async (_, init) => {
    assert.equal(init.redirect, "manual");
    assert(!init.body.includes("PRIVATE_MARKER"));
    for (const resource of JSON.parse(init.body).resourceSpans)
      for (const group of resource.scopeSpans)
        for (const span of group.spans) names.add(span.name);
    return Response.json({});
  },
});
const pool = createHibernatingIsolatePool({
  tracerProvider,
  hibernateAfterMs: 0,
});
try {
  await pool.run("demo", async () => 42);
} finally {
  await pool.dispose();
}
const tenant = process.cwd() + "/tenants/demo";
mkdirSync(tenant, { recursive: true });
writeFileSync(
  tenant + "/package.json",
  JSON.stringify({ name: "demo", scripts: { start: "bun server.ts" } }),
);
writeFileSync(
  tenant + "/server.ts",
  'Bun.serve({hostname:"127.0.0.1",port:Number(process.env.PORT),fetch:()=>new Response("ok")})',
);
const runtime = createRuntime({
  tracerProvider,
  source: { kind: "directory", root: process.cwd() + "/tenants" },
});
try {
  await runtime.ensure("demo");
  await runtime.kill("demo");
} finally {
  await runtime.dispose();
}
const router = createRouter({
  tracerProvider,
  shards: [{ id: "one", weight: 1, url: "https://shard.invalid" }],
});
assert.equal(router.route({ tenantId: "demo" }).decision, "allow");
const dispatcher = createDispatcher({
  tracerProvider,
  email: memoryEmailAdapter(),
});
await dispatcher.email({
  tenant: "demo",
  subject: "test",
  text: "example",
  to: "demo@example.invalid",
});
const broker = createSecretBroker({
  tracerProvider,
  adapter: inMemoryAdapter({ initial: { EXAMPLE: "PRIVATE_MARKER" } }),
});
await broker.resolve("EXAMPLE");
const engine = createSyncEngine({ instanceId: "test", tracerProvider });
engine.registerMutation(defineMutation({ name: "check", handler: () => 42 }));
await engine.runMutation("check", {}, {});
const jobs = defineJobs({ test: Type.Object({}) });
const store = createInMemoryJobStore(jobs);
const worker = createQueueWorker({
  registry: createJobRegistry(jobs).on("test", () => {}),
  store,
  tracerProvider,
});
await store.enqueue({ kind: "test", payload: {} });
await worker.runOnce();
const app = new Elysia()
  .use(
    rateLimit({
      algorithm: fixedWindow({ periodMs: 5000, requestsPerPeriod: 1 }),
      key: () => "example",
      tracerProvider,
    }),
  )
  .get("/", () => "ok");
assert.equal((await app.handle(new Request("http://localhost/"))).status, 200);
await tracerProvider.shutdown();
for (const name of [
  "isolated_jsc.run",
  "runtime.spawn",
  "router.route",
  "dispatch.email.send",
  "secrets.resolve",
  "sync.runMutation",
  "queue.runJob",
  "ratelimit.check",
])
  assert(names.has(name), name);
const stats = tracerProvider.metrics();
assert.equal(stats.queued, 0);
assert.equal(stats.droppedDueToQueueLimit, 0);
assert.equal(stats.batchErrors, 0);
assert.equal(stats.exported, stats.sampled);
assert(stats.exported >= names.size);
const registry = createMetricsRegistry();
registry.register("telemetry", () => [
  gauge("test_exported", tracerProvider.metrics().exported),
]);
assert(
  (await registry.render())
    .split("\n")
    .includes("test_exported " + stats.exported),
);
