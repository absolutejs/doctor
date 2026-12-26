import assert from "node:assert/strict";
import {
  createPlan,
  computeInvoice,
  readProviderBalances,
} from "@absolutejs/billing";
import { collectBody, parseByteRange, validateKey } from "@absolutejs/blob";
import {
  createCompliancePolicy,
  createMemoryMessagingConsentStore,
  createMessagingConsentLedger,
  createMessagingConsentDispatchPolicy,
  createNotificationPreferences,
} from "@absolutejs/compliance";
import {
  createConsentStore,
  resolveRegion,
  guardConsent,
} from "@absolutejs/consent";
import { createPool, defineTask, capacity } from "@absolutejs/compute";

const plan = createPlan({
  name: "metered",
  pricedDimensions: { calls: { label: "Calls", perUnitMicros: 1 } },
  metadata: { tier: "paid" },
});
const invoice = {
  plan,
  period: { start: 0, end: 1 },
  tenant: "local",
  usage: { calls: 2 },
};
assert.equal(computeInvoice(invoice).totalMicros, 2);
assert.throws(() => computeInvoice({ ...invoice, tenant: " local" }));
assert.throws(() => createPlan({ ...plan, metadata: { tier: 1 } }));
assert.throws(() =>
  createPlan({
    ...plan,
    pricedDimensions: { calls: { label: "", perUnitMicros: 1 } },
  }),
);
const [snapshot] = await readProviderBalances({
  pinecone: {
    tokensUsed: 2,
    monthlyTokenLimit: null,
    monthlyBudgetTokens: 10,
    capturedAt: "2026-12-01",
  },
});
assert.equal(snapshot.limit, null);
assert.equal(snapshot.remaining, null);
validateKey("files/a");
for (const key of ["a/..", "a/./b", "a//b", "a/", "/a", "a\\b", "a\0b"])
  assert.throws(() => validateKey(key));
assert.equal((await collectBody("é", { maxBytes: 2 })).length, 2);
await assert.rejects(collectBody("é", { maxBytes: 1 }));
assert.deepEqual(parseByteRange("bytes=1-9", 3), {
  kind: "range",
  range: { start: 1, end: 2 },
});
assert.equal(parseByteRange("bytes=-0", 3).kind, "unsatisfiable");
assert.equal(parseByteRange("bytes=2-1", 3).kind, "none");
const classifications = { logs: { id: "logs", retentionMs: Infinity } };
createCompliancePolicy({
  classifications,
  tenantOverrides: { t: { logs: { retentionMs: 0 } } },
});
assert.throws(() =>
  createCompliancePolicy({
    classifications,
    tenantOverrides: { t: { missing: { retentionMs: 0 } } },
  }),
);
assert.throws(() =>
  createCompliancePolicy({
    classifications,
    tenantOverrides: { t: { logs: { id: "changed" } } },
  }),
);
const scope = {
  recipient: "+12125550123",
  programId: "alerts",
  purpose: "status",
  transport: "sms",
};
const ledger = createMessagingConsentLedger({
  store: createMemoryMessagingConsentStore(),
});
assert.equal((await ledger.decision(scope)).allowed, false);
const proof = { at: 1, source: "fixture" };
await ledger.grant(scope, proof);
assert.equal((await ledger.decision(scope)).allowed, true);
const policy = createMessagingConsentDispatchPolicy({ ledger });
const context = {
  channel: "messaging",
  message: {
    to: { address: scope.recipient, transport: "sms" },
    consent: { programId: "alerts", purpose: "status" },
  },
};
assert.equal((await policy.evaluate(context)).allowed, true);
context.message.fallbacks = [{ transport: "mms" }];
assert.equal((await policy.evaluate(context)).allowed, false);
await ledger.revoke(scope, proof);
assert.equal((await ledger.decision(scope)).code, "revoked");
assert.equal((await ledger.history(scope)).length, 2);
await assert.rejects(ledger.grant(scope, { ...proof, at: Date.now() + 60000 }));
const prefs = createNotificationPreferences({
  store: {
    transaction() {
      throw Error("Unexpected transaction");
    },
  },
  verifyEvidence() {
    return true;
  },
  resolve() {},
});
const event = {
  tenant: "t",
  id: "e",
  kind: "grant",
  owner: "a",
  purpose: "p",
  evidence: "ref",
  at: 0,
  channel: "sms",
  destination: "bad",
};
await assert.rejects(prefs.record(event), /permission or evidence/);
await assert.rejects(
  prefs.adopt({ ...event, destination: scope.recipient }, " "),
  /permission or evidence/,
);
const rules = { fallback: "opt-in", optOutCountries: ["US"] };
const region = resolveRegion({ country: "us", rules });
assert.equal(region.regime, "opt-out");
assert.throws(() =>
  resolveRegion({ rules: { ...rules, optOutCountries: ["us"] } }),
);
const config = {
  categories: ["ads", "stats"],
  region,
  storage: null,
  gpcCategories: ["ads"],
  now: () => 1,
};
assert.throws(() =>
  createConsentStore({ ...config, gpcCategories: ["other"] }),
);
const store = createConsentStore(config);
assert.throws(() => store.decide({ other: true }));
assert.throws(() => store.setRegion({ ...region, source: "unknown" }));
assert.throws(() => guardConsent({ category: "other", store, start() {} }));
store.decide({ ads: true });
store.setGpc(true);
assert.equal(store.getState().choices.ads, false);
assert.equal(
  store.applyRemote({ choices: { ads: true }, decidedAt: 2 }),
  false,
);
assert.equal(
  store.applyRemote({
    choices: { ads: true },
    decidedAt: 0,
    provenance: { source: "reject-all", gpc: false, region },
  }),
  false,
);
assert.throws(() => capacity({ processes: 0 }));
assert.equal(
  capacity(
    { processes: 2, maxWorkers: 4, reserveMiB: 0 },
    { cpu: 4, bytes: 512 * 1048576 },
  ),
  2,
);
assert.throws(() => defineTask("https://local.test/task", (x) => x));
const task = defineTask(import.meta.url, (x) => x);
for (const options of [
  { binaryMiB: 1 },
  { maxReplyBytes: 67108865 },
  { isolation: "process", binaryMiB: 65 },
  { sharedMemory: true },
])
  assert.throws(() => createPool(options));
const pool = createPool({
  isolation: "process",
  binaryMiB: 2,
  maxReplyBytes: 67108864,
});
try {
  await assert.rejects(
    pool.run(task, new Uint8Array(), { binaryMiB: 3 }),
    /ceiling/,
  );
  assert.throws(
    () => pool.stream(task, new ReadableStream(), { chunkBytes: 2097153 }),
    /chunkBytes/,
  );
} finally {
  await pool.close();
}
console.log("Five installed platform runtime fixtures passed");
