// Runs in an isolated project. No external APIs, real credentials or database.
import assert from "node:assert/strict";
import {
  createArazzoHttpActionProjection,
  executeArazzoWorkflow,
  discoverArazzo,
} from "@absolutejs/arazzo";
import { loadScript, downloadAttachment } from "@absolutejs/attach";
import { audienseSource } from "@absolutejs/audience-audiense";
import { auditElysia } from "@absolutejs/audit-elysia";
import { Elysia } from "elysia";
import { trace, context } from "@opentelemetry/api";
import {
  createGoogleCalendarWatchClient,
  createGoogleCalendarReader,
} from "@absolutejs/calendar/google";
import {
  validateTenders,
  reservationExpiresAt,
  createWebhookDeliveryAdapter,
} from "@absolutejs/commerce-operations";
import {
  createWishesPayment,
  verifyWishesWebhook,
} from "@absolutejs/commerce-wishes";
import { createBrowserTracker } from "@absolutejs/insights/browser";
import { createInsights } from "@absolutejs/insights";
import { routeShape, startPerformanceRollup } from "@absolutejs/performance";
import {
  defineTrackingCatalog,
  validateTrackingEvent,
} from "@absolutejs/product-analytics";
import { readWebpage, mapWebsite } from "@absolutejs/search/web";
import {
  createSupportDesk,
  forRequesterTicket,
  forRequesterMessage,
} from "@absolutejs/support";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  useTourActions,
  useTourConditions,
  useTourController,
} from "@absolutejs/tour";
import {
  createMemoryFeedStore,
  emptyFeedCursor,
  syncFeed,
} from "@absolutejs/vulnerabilities";
import {
  createEvidenceWitnessSigningState,
  rotateEvidenceWitnessSigningState,
  encodeEvidenceWitnessSigningState,
  parseEvidenceWitnessSigningState,
} from "@absolutejs/vulnerabilities-witness";
import {
  ensurePostgresEvidenceWitnessSchema,
  createPostgresEvidenceWitnessStore,
} from "@absolutejs/vulnerabilities-witness/postgres";
import { createHmac } from "node:crypto";
const unexpected = () => {
  throw Error("Unexpected external call");
};
globalThis.fetch = unexpected;
const now = "2025-01-01T00:00:00.000Z";
{
  const { document, openapi } = createArazzoHttpActionProjection({
    title: "test",
    version: "1.0.0",
    openapiUrl: "https://example.org/api",
    security: {
      authorizationUrl: "https://example.org/auth",
      tokenUrl: "https://example.org/token",
      schemeName: "customer",
      scopes: { read: "Read" },
    },
    actions: [
      {
        path: "/test",
        inputSchema: { type: "object", properties: {} },
        outputSchema: { type: "object" },
        operationId: "test",
        workflowId: "run",
      },
    ],
  });
  assert.deepEqual(openapi.security, [{ customer: ["read"] }]);
  await assert.rejects(
    executeArazzoWorkflow(document, "run", {
      adapter: { executeOperation: unexpected },
    }),
    /authoriz/i,
  );
  const loaded = await discoverArazzo("https://example.org/spec", {
    fetch: async (_url, opts) => {
      assert.equal(opts.redirect, "error");
      return Response.json(document);
    },
  });
  assert.equal(loaded.workflows[0].workflowId, "run");
  console.log("arazzo");
}
{
  const scripts = [];
  globalThis.document = {
    createElement: () => ({
      setAttribute(k, v) {
        this[k] = v;
      },
    }),
    head: {
      appendChild(node) {
        scripts.push(node);
        node.onload();
      },
    },
  };
  await loadScript("/assets/demo.js", { integrity: "test" });
  await loadScript("/assets/demo.js");
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].integrity, "test");
  delete globalThis.document;
  globalThis.fetch = async (url, init) => {
    assert.equal(init.credentials, "omit");
    assert.equal(url, "https://example.org/file");
    return new Response("demo");
  };
  const file = await downloadAttachment(
    "https://example.org/file",
    "test.txt",
    { credentials: "omit" },
  );
  assert.equal(file.name, "test.txt");
  globalThis.fetch = unexpected;
  console.log("attach");
}
{
  const calls = [];
  const source = audienseSource({
    clientId: "demo",
    clientSecret: "example",
    defaultBaselineId: "base",
    fetch: async (url) => {
      if (url.endsWith("/login/token"))
        return Response.json({ access_token: "demo", expires_in: 3600 });
      calls.push(url);
      return Response.json({ influencers: [] });
    },
  });
  const registry = new Map([[source.provider, source]]);
  const ref = { id: "1", meta: { influencersId: "2" } };
  await registry.get("audiense").affinities(ref);
  await source.affinities({
    ...ref,
    meta: { ...ref.meta, baselineId: "custom" },
  });
  assert(calls[0].endsWith("/compared_to/base"));
  assert(calls[1].endsWith("/compared_to/custom"));
  console.log("audience-audiense");
}
{
  const traceId = "1".repeat(32);
  const active = trace.setSpanContext(context.active(), {
    traceId,
    spanId: "2".repeat(16),
    traceFlags: 1,
  });
  context.setGlobalContextManager({
    active: () => active,
    enable() {
      return this;
    },
    disable() {
      return this;
    },
    bind(_ctx, target) {
      return target;
    },
    with(_ctx, fn, self, ...args) {
      return fn.apply(self, args);
    },
  });
  const events = [];
  const plugin = auditElysia({
    audit: {
      append: async (e) => {
        events.push(e);
      },
    },
    actor: () => "test",
    correlateOtelTraceId: true,
    redact: () => ({ visible: true }),
  });
  const app = new Elysia().use(plugin).get("/test", () => "ok");
  assert.equal(
    (await app.handle(new Request("http://localhost/test"))).status,
    200,
  );
  for (let i = 0; i < 30 && !events.length; i++) await Bun.sleep(10);
  assert.equal(events.length, 1);
  assert.equal(events[0].target, "GET /test");
  assert.equal(events[0].metadata.visible, true);
  assert.equal(events[0].metadata.traceId, traceId);
  context.disable();
  console.log("audit-elysia");
}
{
  const reader = createGoogleCalendarReader({
    accessToken: "test",
    fetch: async (url) => {
      assert.equal(new URL(url).searchParams.get("pageToken"), "next");
      return Response.json({ items: [], nextSyncToken: "sync" });
    },
  });
  assert.equal(
    (await reader.listEvents({ pageToken: "next" })).nextSyncToken,
    "sync",
  );
  await assert.rejects(
    reader.listEvents({ syncToken: "sync", timeMin: now }),
    /filter/i,
  );
  const watch = createGoogleCalendarWatchClient({
    accessToken: "test",
    fetch: async (url, init) => {
      const data = JSON.parse(init.body);
      if (url.endsWith("/stop")) {
        assert.equal(data.resourceId, "resource");
        return new Response(null, { status: 204 });
      }
      return Response.json({
        id: data.id,
        expiration: String(Date.now() + 600000),
        resourceId: "resource",
        resourceUri: "https://example.org/feed",
      });
    },
  });
  const lease = await watch.watchEvents({
    id: "demo",
    address: "https://example.org/receive",
    token: "channel",
    ttlSeconds: 600,
  });
  await watch.stop({ id: lease.id, resourceId: lease.resourceId });
  console.log("calendar");
}
{
  assert.equal(
    validateTenders(50, [{ amountCents: 60, kind: "cash" }]).changeCents,
    10,
  );
  assert.throws(() =>
    validateTenders(100, [{ amountCents: 99, kind: "cash" }]),
  );
  assert.equal(
    reservationExpiresAt(new Date(0), "quote", { quoteMinutes: 10 }).getTime(),
    600000,
  );
  const adapter = createWebhookDeliveryAdapter({
    id: "demo",
    url: "https://example.org/route",
  });
  globalThis.fetch = async (url) => {
    assert.equal(url, "https://example.org/route");
    return Response.json({ ok: true });
  };
  assert((await new Map([[adapter.id, adapter]]).get("demo").dispatch({})).ok);
  globalThis.fetch = unexpected;
  console.log("commerce-operations");
}
{
  const body = '{"demo": true}',
    nonce = "1",
    key = "test";
  const signature =
    "t=" +
    nonce +
    ",s=" +
    createHmac("sha256", key)
      .update(nonce + "." + body)
      .digest("hex");
  assert(verifyWishesWebhook(body, signature, key));
  assert(!verifyWishesWebhook(body.trim() + " ", signature, key));
  const client = createWishesPayment({
    privateKey: "private",
    publicKey: "public",
    fetch: async () =>
      new Response(
        "<transaction><transaction_id>1</transaction_id><order_id>demo</order_id><condition>complete</condition><currency>USD</currency><action><action_type>sale</action_type><success>1</success><amount>1.25</amount></action></transaction>",
      ),
  });
  assert.equal(
    (await client.verifySale({ orderId: "demo", amountCents: 125 })).id,
    "1",
  );
  await assert.rejects(
    client.verifySale({ orderId: "demo", amountCents: 126 }),
    /amount/i,
  );
  console.log("commerce-wishes");
}
const db = drizzle.mock();
{
  assert.equal(typeof createInsights({ db }).track, "function");
  globalThis.window = Object.assign(new EventTarget(), {
    location: { pathname: "/test" },
  });
  globalThis.document = new EventTarget();
  let enabled = true;
  const sent = [];
  const tracker = createBrowserTracker({
    enabled: () => enabled,
    storage: null,
    transport: async (batch) => {
      sent.push(...batch);
    },
  });
  tracker.track("discard");
  enabled = false;
  await tracker.flush();
  tracker.track("denied");
  enabled = true;
  tracker.track("accepted");
  await tracker.stop();
  assert.deepEqual(
    sent.map((e) => e.name),
    ["accepted"],
  );
  delete globalThis.window;
  delete globalThis.document;
  console.log("insights");
}
{
  assert.equal(
    routeShape("/account/abc", {
      placeholder: ":account",
      idPatterns: [/^abc$/],
    }),
    "/account/:account",
  );
  const stop = startPerformanceRollup(db, {
    warmupMs: 60000,
    alsoRun: [unexpected],
  });
  stop();
  console.log("performance");
}
{
  const catalog = defineTrackingCatalog([
    {
      event: "hello",
      version: 2,
      meaning: "Hello",
      source: "browser",
      label: "Hello",
      owner: "team",
      consent: true,
      retentionDays: 10,
      fields: { id: { kind: "number", minimum: 1, required: true } },
    },
  ]);
  assert.equal(
    validateTrackingEvent(catalog, "hello", 1, {}),
    "unsupported-version",
  );
  assert.equal(validateTrackingEvent(catalog, "hello", 2, { id: 1 }), null);
  assert.equal(
    validateTrackingEvent(catalog, "hello", 2, { id: 0 }),
    "invalid-field",
  );
  console.log("product-analytics");
}
{
  const url = "https://example.org/",
    denied = [];
  const robots = {
    allows: async (u) => {
      denied.push(u);
      return false;
    },
    sitemaps: async () => [],
    userAgent: "DoctorTest",
  };
  let attempts = 0;
  const fetchResource = async () => {
    attempts++;
    throw Error("Unexpected request");
  };
  await readWebpage({ url, robots, fetchResource });
  await mapWebsite({ url, robots, fetchResource });
  assert(denied.length >= 2);
  assert.equal(attempts, 0);
  console.log("search");
}
{
  assert.equal(typeof createSupportDesk({ db }).analytics, "function");
  const row = {
    internalNotes: "private",
    diagnosticNote: "private",
    fix: { commit: "private" },
  };
  assert.equal(
    JSON.stringify(forRequesterTicket(row)).includes("private"),
    false,
  );
  assert.equal(
    JSON.stringify(
      forRequesterMessage({ meta: { fixCommit: "private" } }),
    ).includes("private"),
    false,
  );
  assert.equal(row.fix.commit, "private");
  console.log("support");
}
{
  const actions = useTourActions("demo"),
    conditions = useTourConditions("demo"),
    controller = useTourController("demo");
  const remove = actions.register("start", () => controller.start());
  actions.resolve("start")();
  assert.equal(controller.active.value, true);
  const unregister = conditions.register(
    "active",
    () => controller.active.value,
  );
  assert(conditions.resolve("active")());
  controller.stop();
  assert(!conditions.resolve("active")());
  remove();
  unregister();
  assert.equal(actions.resolve("start"), undefined);
  console.log("tour");
}
{
  const store = createMemoryFeedStore();
  const adapter = {
    descriptor: {
      name: "fixture",
      url: "https://example.org/data",
      id: "fixture",
    },
    fetch: async () => ({
      status: "updated",
      cursor: emptyFeedCursor(),
      fetchedAt: now,
      records: [],
      replaceAll: true,
      revision: null,
    }),
  };
  const result = await syncFeed({
    store,
    adapter,
    maxStaleMs: 60000,
    now: Date.parse(now),
  });
  assert.equal(result.status, "updated");
  assert(await store.load("fixture"));
  console.log("vulnerabilities");
}
{
  const history = [];
  const sql = Object.assign(
    async (parts) => {
      history.push(parts.join(""));
      return [];
    },
    {
      unsafe: async (query) => {
        history.push(query);
      },
    },
  );
  await ensurePostgresEvidenceWitnessSchema(sql);
  await createPostgresEvidenceWitnessStore(sql).latest("fixture");
  assert.match(history[0], /CREATE TABLE/);
  assert.match(history.at(-1), /SELECT/);
  const state = createEvidenceWitnessSigningState(now);
  const rotated = rotateEvidenceWitnessSigningState(
    state,
    "2025-01-02T00:00:00.000Z",
  );
  assert.equal(
    parseEvidenceWitnessSigningState(
      JSON.parse(encodeEvidenceWitnessSigningState(rotated)),
    ).transitions.length,
    1,
  );
  console.log("vulnerabilities-witness");
}
