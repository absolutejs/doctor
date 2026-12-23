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
  const send = (key) =>
    sender.send(options, target, {
      body: "offline",
      idempotencyKey: "push:" + key,
    });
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
