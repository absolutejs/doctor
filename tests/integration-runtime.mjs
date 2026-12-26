// Copied into the pinned consumer by integration-runtime-consumer.mjs.
import assert from "node:assert/strict";
import { statSync } from "node:fs";
const seen = new Set();
async function load(name) {
  const mod = await import("@absolutejs/" + name);
  seen.add(name.split("/")[0]);
  return mod;
}
let calls = 0;
function blocked() {
  calls++;
  throw Error("Unexpected provider call");
}
globalThis.fetch = blocked;
const url = "https://example.org",
  time = "2026-01-01T00:00:00Z";
const api = (await load("absolute")).createApiClient({
  baseUrl: url,
  fetch: async (path) => {
    assert.equal(path, url + "/demo");
    return Response.json({ ok: true });
  },
});
await api.get("/demo");
assert.equal(
  typeof (await load("absolute/client")).createApiClient,
  "function",
);
const admin = await load("admin");
admin.authorizeSiteAdmin("viewer", "site.read");
assert.throws(() => admin.authorizeSiteAdmin("viewer", "site.deploy"));
const analytics = await load("analytics");
assert.equal(analytics.quantile([0, 1], 1), 1);
assert.throws(() => analytics.quantile([0, 1], 1.01));
assert.throws(() =>
  analytics.defineAnalyticsSchema({
    name: "a",
    dimensions: ["email"],
    measures: [],
  }),
);
const data = new Map();
const store = (await load("attribution")).createAttributionStore({
  now: () => 0,
  storage: {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  },
});
store.capture(url + "/?gclid=demo");
assert.equal(store.hasClickId(), true);
store.clear();
assert.equal(store.hasClickId(), false);
const audience = await load("audience");
const signals = {
  communicationStyle: "plain",
  motivations: [],
  summary: "demo",
  tone: "neutral",
  values: [],
};
assert.deepEqual(
  await audience.inferPsychographics(
    { name: "demo" },
    { generateObject: async (req) => ({ object: req.validate(signals) }) },
  ),
  signals,
);
const blog = await load("blog");
assert.equal(blog.defineAuthor({ id: "a", name: "A" }).kind, "person");
assert.throws(() => blog.defineAuthor({ id: "Bad", name: "A" }));
const chat = await load("chat");
const matrix = await load("chat-matrix");
const mx = {
  connectionId: "a",
  accessToken: "demo",
  homeserver: url,
  fetch: blocked,
};
assert.throws(() =>
  matrix.createMatrixChatAdapter({ ...mx, homeserver: "http://example.org" }),
);
const adapter = matrix.createMatrixChatAdapter(mx);
await assert.rejects(adapter.listMessages("bad", null));
await assert.rejects(adapter.listConversations("cursor"));
assert.equal(
  await chat.syncChatPage(
    {
      ...adapter,
      readChanges: async () => ({
        kind: "page",
        changes: [],
        nextCheckpoint: "1",
      }),
    },
    { getCheckpoint: async () => null, commit: async () => true },
  ),
  "applied",
);
const { chooseWeightedEdition } = await load("collectibles");
const edition = { key: "a", label: "A", weight: 1, supply: 1 };
assert.equal(chooseWeightedEdition("a", [edition]), "a");
assert.throws(() => chooseWeightedEdition("a", [{ ...edition, weight: 0 }]));
assert.match(
  (await load("commerce-barcodes-bwip")).renderBarcodeSvg(
    { humanReadable: "A", value: "A", symbology: "qr" },
    { scale: 1 },
  ),
  /<svg/,
);
const promo = (
  await load("commerce-operations-promostandards")
).createPromoStandardsAdapter({
  id: "a",
  credentials: { accountId: "x", password: "test" },
  transport: { inventoryEndpoint: url, purchaseOrderEndpoint: url },
});
await assert.rejects(promo.inventory({ limit: 1 }), /mapper/);
assert.deepEqual(
  (await load("commerce-programs")).allocateFixedKitPrice(10, [
    { id: "a", unitPriceCents: 10, quantity: 1 },
  ]),
  [{ id: "a", totalCents: 10 }],
);
assert.equal(
  (await load("commerce-stores")).calculateStoreEarningsCents({
    policy: { mode: "percentage_of_sale", basisPoints: 10000 },
    quantity: 1,
    saleCents: 5,
    productionCents: 1,
    paymentFeeCents: 0,
  }),
  5,
);
assert.deepEqual((await load("dbml")).groupByPrefix([], 1), []);
const devices = await load("devices");
assert.ok(devices.createDevicePushLifecycle(async () => false));
const restore = devices.installDeviceAdapter({
  runtime: "test",
  lifecycle: { getState: blocked, onChange: blocked },
  links: { getLaunchUrl: blocked, onOpen: blocked, openExternal: blocked },
  platform: { getInfo: blocked },
  network: { getStatus: blocked, onChange: blocked },
  storage: {
    get: blocked,
    set: blocked,
    clear: blocked,
    keys: blocked,
    remove: blocked,
  },
});
restore();
const { defineE2EEProviderManifest } = await load("e2ee");
const manifest = {
  contract: 1,
  costModel: "byo",
  description: "test",
  id: "demo",
  packageName: "@absolutejs/e2ee-demo",
  version: "1",
  roles: ["messaging"],
  protocols: ["demo"],
  runtimes: ["bun"],
  security: {
    assurance: "experimental",
    privateKeyProtection: "non-exportable",
    forwardSecrecy: false,
    operatorCanDecrypt: false,
    postCompromiseSecurity: false,
    postQuantum: false,
    supportedModes: ["strict-e2ee"],
  },
};
defineE2EEProviderManifest(manifest);
assert.throws(() => defineE2EEProviderManifest({ ...manifest, roles: [] }));
assert.throws(() =>
  defineE2EEProviderManifest({
    ...manifest,
    security: { ...manifest.security, operatorCanDecrypt: true },
  }),
);
const mls = await load("e2ee-mls");
const opts = {
  authenticationService: {
    issueDeviceCredential: blocked,
    sameIdentity: blocked,
    validateDeviceCredential: blocked,
  },
  stateProtection: { open: blocked, seal: blocked },
};
assert.ok(await mls.createMlsMessagingProvider(opts));
await assert.rejects(
  mls.createMlsMessagingProvider({ ...opts, maxPlaintextBytes: 0 }),
);
const { createWebCryptoEnvelopeProvider } = await load("e2ee-webcrypto");
assert.ok(
  createWebCryptoEnvelopeProvider({ resolveRecipientPrivateKey: blocked }),
);
assert.throws(() =>
  createWebCryptoEnvelopeProvider({
    resolveRecipientPrivateKey: blocked,
    maxPlaintextBytes: 0,
  }),
);
assert.ok(
  (await load("enrich/health")).createEnrichHealthChecks({
    exclude: ["enrich_dns"],
  }),
);
const ds = await load("esign-docusign"),
  db = await load("esign-dropbox-sign");
const config = {
  fetch: blocked,
  clientId: "demo",
  clientSecret: "demo",
  environment: "sandbox",
};
const account = {
  accessToken: "demo",
  accountId: "demo",
  hmacSecrets: ["test"],
  fetch: blocked,
};
assert.throws(() => ds.docusign({ ...account, baseUri: url }));
assert.ok(ds.docusign({ ...account, baseUri: "https://demo.docusign.net" }));
assert.ok(
  db.dropboxSign({
    ...config,
    webhookApiKey: "test",
    apiKey: "test",
    testMode: true,
  }),
);
for (const oauth of [ds.docusignOAuth(config), db.dropboxSignOAuth(config)])
  assert.equal(
    new URL(
      oauth.authorizationUrl({ state: "s", redirectUri: url }),
    ).searchParams.get("state"),
    "s",
  );
const h = await load("handoff");
const recorder = h.createHandoffRecorder({ store: h.memoryHandoffStore() });
await recorder.record({
  correlationId: "a",
  service: "b",
  operation: "c",
  source: "host",
  outcome: "started",
});
assert.ok(await recorder.summary({ correlationId: "a" }));
const keys = (await load("hotkeys")).createHotkeyRegistry(() => 0);
const stop = keys.register("a", blocked);
assert.equal(keys.bindings().length, 1);
stop();
assert.equal(keys.bindings().length, 0);
const kt = await load("key-transparency"),
  memory = await load("key-transparency-memory");
const provider = await memory.createMemoryKeyTransparencyProvider({
  logId: "log",
  verifyUpdateAuthorization: blocked,
});
const trust = {
  provider,
  store: { load: blocked, save: blocked },
  maxEvidenceAgeMs: 0,
};
assert.ok(kt.createKeyTransparencyClient(trust));
assert.throws(() =>
  kt.createKeyTransparencyClient({ ...trust, clockSkewMs: -1 }),
);
const bridge = await load("machines-bridge");
assert.match(String(bridge.toWebSocketUrl(url, "/sync/ws")), /^wss:/);
const market = await load("marketplace");
assert.equal(market.assertIdempotencyKey("x".repeat(200)).length, 200);
assert.throws(() => market.assertIdempotencyKey("x".repeat(201)));
const ledger = (await load("partnership")).createCandidateLedger(
  {
    listEntries: async () => [],
    saveEntry: blocked,
    findShared: blocked,
    saveShared: blocked,
  },
  {
    memoryDays: 1,
    blockedRetryHours: 1,
    identityRulesVersion: 1,
    fitRulesVersion: 1,
    staleBudget: 0,
  },
);
assert.deepEqual(
  await ledger.entriesFor({ ownerId: "a", intakeId: null }, "company"),
  [],
);
const rapier = await load("rapier3d");
await rapier.init();
rapier.reserveMemory(65536);
const { createCoalescedInvalidation } = await load("rendering");
let frames = 0;
const render = createCoalescedInvalidation({
  minimumIntervalMs: 60000,
  invalidate() {
    frames++;
  },
});
render.request();
render.dispose();
assert.equal(frames, 1);
assert.throws(() =>
  createCoalescedInvalidation({ minimumIntervalMs: 60001, invalidate() {} }),
);
assert.ok(statSync("node_modules/@absolutejs/renown/dist/cli.mjs").size);
seen.add("renown");
assert.match((await load("reports")).toCsv(["A"], [["a,b"]]), /"a,b"/);
assert.ok(
  (await load("scoped-state")).scopedState({
    cart: { value: [], preserve: false },
  }),
);
assert.ok((await load("svg-parts")).parseSvg("<svg><path/></svg>"));
assert.equal((await load("theme")).resolveTheme("system", true), "dark");
assert.equal(
  (await load("vue-composables")).useOffsetPagination({ total: 0, pageSize: 1 })
    .offset.value,
  0,
);
const epss = await load("vulnerabilities-epss");
const ids = ["CVE-2026-1234", "CVE-2026-1235"];
assert.equal(epss.batchEpssCves(ids, { maxBatchSize: 1 }).length, 2);
assert.throws(() => epss.batchEpssCves(ids, { maxBatchSize: 0 }));
const kev = await load("vulnerabilities-kev");
assert.equal(
  kev.normalizeKevCatalog({
    title: "KEV",
    count: 0,
    catalogVersion: "1",
    dateReleased: time,
    vulnerabilities: [],
  }).count,
  0,
);
const osv = await load("vulnerabilities-osv");
assert.ok(
  osv.normalizeOsvAdvisory(
    { id: "OSV-1", modified: time },
    { fetchedAt: time },
  ),
);
assert.throws(() => osv.createOsvAdapter({ queries: [] }));
const report = await load("vulnerabilities-report");
assert.equal(
  report.createVulnerabilitySecurityReport({
    generatedAt: time,
    issues: [],
    title: "Test",
    scope: "demo",
    reportId: "r",
    preparedBy: "a",
    preparedFor: "b",
    source: { name: "demo", reference: null, assessedAt: null },
  }).summary.total,
  0,
);
assert.equal(calls, 0);
assert.equal(seen.size, 40);
console.log("Verified", seen.size, "offline package fixtures");
