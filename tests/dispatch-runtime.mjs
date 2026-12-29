import assert from "node:assert/strict";
import {
  createDispatcher,
  createPushLifecycle,
  memoryEmailAdapter,
  memoryPushAdapter,
  memoryMessagingAdapter,
  memoryPushSubscriptionStore,
  memoryPushFanoutClaimStore,
} from "@absolutejs/dispatch";
for (const factory of [
  memoryEmailAdapter,
  memoryMessagingAdapter,
  memoryPushAdapter,
]) {
  assert.throws(() => factory({ max: -1 }), /max/);
  assert.throws(() => factory({ max: Infinity }), /max/);
}
const email = memoryEmailAdapter({ max: 1 });
assert.throws(() => createDispatcher({ email }), /authorization/);
const dispatcher = createDispatcher({ email, synthetic: true });
for (const subject of ["first", "second"])
  await dispatcher.email({
    to: "fixture@example.test",
    subject,
    text: "fixture",
  });
assert.deepEqual(
  email.inspect().map((item) => item.subject),
  ["second"],
);
assert.equal(dispatcher.metrics().sent, 2);
const store = memoryPushSubscriptionStore();
const push = memoryPushAdapter();
const lifecycle = createPushLifecycle({
  synthetic: true,
  store,
  claimStore: memoryPushFanoutClaimStore(),
  adapterFor: () => push,
});
const target = { tenant: "fixture", userId: "one" };
const { installationId } = await lifecycle.registerInstallation({
  ...target,
  platform: "fcm",
  token: "fake",
});
await assert.rejects(
  lifecycle.removeInstallation({ ...target, installationId, userId: "two" }),
  /principal/,
);
const message = { body: "fixture", idempotencyKey: "test" };
await lifecycle.send(target, message);
await lifecycle.send(target, message);
assert.equal(push.inspect().length, 1);
await lifecycle.removeInstallation({ ...target, installationId });
assert.equal((await lifecycle.send(target, message)).targeted, 0);
console.log("Dispatch retention, ownership and deduplicated fanout passed");
