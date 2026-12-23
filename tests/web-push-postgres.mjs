import {
  createNotificationPreferences,
  postgresNotificationStore,
  NOTIFICATION_SCHEMA_SQL,
} from "@absolutejs/compliance";
// Run only in the installed consumer on a disposable PostgreSQL database.
import { SQL } from "bun";
import { createECDH, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import * as d from "@absolutejs/dispatch";
import * as pg from "@absolutejs/dispatch-push-postgres";
import { createWebPush } from "@absolutejs/pwa";
import webpush from "web-push";
const db = new SQL(process.env.DISPATCH_TEST_DATABASE_URL);
let count = 0,
  attempt,
  fail = false;
const runner = {
  transaction: (fn) =>
    db.begin((tx) =>
      fn({
        query: async (q, args) => {
          if (fail && q.includes("invalid_reason='provider-invalid'"))
            throw Error("write unavailable");
          const rows = await tx.unsafe(q, args ?? []);
          return { rows, rowCount: rows.count };
        },
      }),
    ),
};
const store = pg.createPostgresPushSubscriptionStore(runner);
const saved = new Map();
const capture = d.createPostgresDispatchCapture(runner, {
  seal: async (k, v) => {
    saved.set(k, v);
    return k;
  },
  open: async (k) => saved.get(k),
});
const tenant = "native",
  userId = "test",
  target = { tenant, userId };
const ledger = d.createPostgresDispatchLedger({
  runner,
  tenant,
  account: "account",
  results: {
    save: async (k, v) => {
      saved.set(k, v);
    },
    load: async (k) => saved.get(k),
  },
  verifyReview: async () => false,
});
const preferences = createNotificationPreferences({
  store: postgresNotificationStore(runner),
  verifyEvidence: async (e) => e.evidence === "proof",
  resolve: async (r, t) => ({
    owner: userId,
    canonical: t.destination,
    revision: "verified",
    allowed: true,
  }),
});
const p = {
  account: "account",
  tenant,
  cutover: "push",
  ledger,
  authorize: async (a) => {
    if (a.provider) attempt = a;
    return true;
  },
  approve: async (ctx) => ({
    ...ctx,
    authorizationId: crypto.randomUUID(),
    expiresAt: Date.now() + 30000,
  }),
  preferences,
  retriesDisabled: async () => true,
  verifyAcceptance: async (a, r) =>
    JSON.stringify(await capture.load(a)) === JSON.stringify(r),
  native: { capture, verifyRegistration: async () => true },
};

try {
  await db
    .unsafe(
      [
        pg.PUSH_SUBSCRIPTION_POSTGRES_SCHEMA,
        d.DISPATCH_SCHEMA_SQL,
        d.DISPATCH_CAPTURE_SQL,
        d.PUSH_ACK_SCHEMA_SQL,
      ].join(";"),
    )
    .simple();
  const sender = createWebPush({
    ...webpush.generateVAPIDKeys(),
    subject: "mailto:ops@example.invalid",
    origins: ["https://push.invalid"],
  });
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const input = {
    ...target,
    route: sender.nativeRoute,
    platform: "webpush",
    subscription: {
      endpoint: "https://push.invalid/token",
      keys: {
        auth: randomBytes(16).toString("base64url"),
        p256dh: ecdh.getPublicKey().toString("base64url"),
      },
    },
  };
  const options = { protection: p, store },
    lifecycle = sender.managed(options);
  let status = 201;
  globalThis.fetch = async (url) => {
    assert.equal(url, input.subscription.endpoint);
    count++;
    return new Response(null, {
      status,
      headers: { Location: "/receipts/one" },
    });
  };
  const first = await lifecycle.registerInstallation(input);
  await assert.rejects(
    lifecycle.registerInstallation({ ...input, userId: "other" }),
  );
  await db.unsafe(NOTIFICATION_SCHEMA_SQL);
  const at = Date.now() - 1000;
  const base = {
    tenant,
    at,
    destination: input.subscription.endpoint,
    channel: "push",
    owner: userId,
    purpose: "updates",
    evidence: "proof",
  };
  await preferences.record({ ...base, kind: "grant", id: "first" });
  const prepare = (key) =>
    preferences.prepare(
      d.notificationRequest(
        p.account,
        "push",
        d.fanoutMessage(
          { body: "offline", idempotencyKey: "push:" + key },
          first.subscription,
        ),
        first.subscription,
      ),
      { essential: false, purpose: base.purpose, evidence: "approval" },
    );
  const send = (key) =>
    sender.send(options, target, {
      body: "offline",
      idempotencyKey: "push:" + key,
    });
  await prepare("stale");
  await preferences.record({
    ...base,
    at: at + 1,
    kind: "deny",
    id: "withdrawn",
  });
  await preferences.record({ ...base, at: at + 2, kind: "grant", id: "again" });
  assert.equal((await send("stale")).suppressed, 1);
  assert.equal(count, 0);
  await prepare("once");
  await prepare("gone");
  assert.equal((await send("once")).accepted, 1);
  const acceptance = await capture.load(attempt);
  assert.equal((await send("once")).accepted, 1);
  assert.equal(count, 1);
  const ack = d.createPostgresPushAcknowledgements({
    runner,
    protection: p,
    verifyDevice: async () => true,
  });
  assert.equal(
    (await ack(attempt, acceptance.push.key, "confirmed")).status,
    "delivered",
  );
  status = 410;
  fail = true;
  assert.equal((await send("gone")).indeterminate, 1);
  fail = false;
  await lifecycle.registerInstallation({
    ...input,
    installationId: first.installationId,
    expectedRevision: first.subscription.revision,
    subscription: {
      ...input.subscription,
      endpoint: "https://push.invalid/replacement",
    },
  });
  assert.equal(
    (await d.recoverNativePush(p, attempt, store)).status,
    "superseded",
  );
  assert.equal(count, 2);
  assert.equal((await store.list(target))[0].enabled, true);
} finally {
  await db.close();
}
