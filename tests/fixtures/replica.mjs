// Copied to the isolated consumer so both replicas use the installed packages.
import { syncSocket } from "@absolutejs/sync";
import { Elysia } from "elysia";
import assert from "node:assert/strict";
import {
  probeSyncDelivery,
  defineMutation,
  defineCollection,
  createSyncEngine,
} from "@absolutejs/sync/engine";
import { createRedisClusterBus } from "@absolutejs/sync-bus-redis";
import { createPostgresClusterBus } from "@absolutejs/sync-bus-pg";
import postgres from "postgres";
import { existsSync } from "node:fs";

const [transport, channel, id] = process.argv.slice(2);
const peer = id === "A" ? "B" : "A";
const db = postgres(process.env.SYNC_BUS_PG_TEST_URL, { max: 2 });
const reader = postgres(process.env.SYNC_BUS_PG_TEST_URL, { max: 1 });
const table = channel + "_" + id.toLowerCase();
const engine = createSyncEngine({
  transaction: (run) => db.begin(async (tx) => run(tx)),
  instanceId: id,
  respondToClusterProbes: true,
});
engine.register(
  defineCollection({
    name: "canaries",
    key: (row) => row.id,
    hydrate: () => [],
    match: () => true,
  }),
);
engine.registerWriter("canaries", {
  insert: async (row, ctx, tx) =>
    (
      await tx`insert into ${tx(table)} (id) values (${row.id}) returning id`
    )[0],
  delete: async (row, ctx, tx) => {
    await tx`delete from ${tx(table)} where id=${row.id}`;
  },
  update: () => {
    throw Error("No updates");
  },
});
engine.registerMutation(
  defineMutation({
    name: "insertCanary",
    handler: async (row, ctx, actions) => {
      await actions.insert("canaries", row);
    },
  }),
);
engine.registerMutation(
  defineMutation({
    name: "removeCanary",
    handler: async (row, ctx, actions) => {
      await actions.delete("canaries", row);
    },
  }),
);
engine.registerMutation(
  defineMutation({
    name: "rollbackCanary",
    handler: async (row, ctx, actions) => {
      await actions.insert("canaries", row);
      throw Error("PRIVATE_MARKER");
    },
  }),
);
const app = new Elysia()
  .use(syncSocket({ engine }))
  .listen({ hostname: "127.0.0.1", port: 0 });
const sql =
  transport === "pg"
    ? postgres(process.env.SYNC_BUS_PG_TEST_URL, { max: 2 })
    : null;
const publisher = sql
  ? null
  : new Bun.RedisClient(process.env.SYNC_BUS_REDIS_TEST_URL);
const sub = sql
  ? null
  : new Bun.RedisClient(process.env.SYNC_BUS_REDIS_TEST_URL);
const bus = sql
  ? createPostgresClusterBus({ sql, channel })
  : createRedisClusterBus({
      publisher,
      channel,
      subscriber: {
        async subscribe(ch, listener) {
          await sub.subscribe(ch, listener);
          return async () => {
            await sub.unsubscribe(ch);
          };
        },
      },
    });
const watchdog = setTimeout(() => process.exit(2), 15000);
let stop,
  created = false;
try {
  await db`create table ${db(table)} (id uuid primary key)`;
  created = true;
  let dropRows = false;
  stop = await engine.connectCluster({
    subscribe: bus.subscribe,
    publish: (message) => {
      if (!dropRows || !message.changes.length) return bus.publish(message);
    },
  });
  await Bun.write(channel + id, String(app.server.port));
  while (!existsSync(channel + peer)) await Bun.sleep(25);
  const report = await engine.probeCluster({
    expectedPeers: [peer],
    timeoutMs: 1000,
  });
  const remote = Number(await Bun.file(channel + peer).text());
  const options = {
    collection: "canaries",
    targets: [app.server.port, remote].map((port) => ({
      url: "ws://127.0.0.1:" + port + "/sync/ws",
    })),
    write: (id) => engine.runMutation("insertCanary", { id }, {}),
    read: async (id) =>
      (await reader`select id from ${reader(table)} where id=${id}`)[0] ?? null,
    remove: (id) => engine.runMutation("removeCanary", { id }, {}),
  };
  const evidence = await probeSyncDelivery(options);
  assert.deepEqual(
    [
      evidence.outcome,
      evidence.committed,
      evidence.delivered,
      evidence.cleanup,
    ],
    ["complete", true, 2, "verified"],
    JSON.stringify(evidence),
  );
  await Bun.write(channel + id + ".delivery.json", JSON.stringify(evidence));
  let rollbackConfirmed = false;
  const rollback = await probeSyncDelivery({
    ...options,
    write: async (rowId) => {
      await assert.rejects(
        engine.runMutation("rollbackCanary", { id: rowId }, {}),
      );
      rollbackConfirmed = (await options.read(rowId)) === null;
      throw Error("PRIVATE_MARKER");
    },
  });
  assert(rollbackConfirmed);
  assert.deepEqual(
    [
      rollback.outcome,
      rollback.delivered,
      rollback.committed,
      rollback.cleanup,
    ],
    ["write", 0, false, "verified"],
  );
  assert(!JSON.stringify(rollback).includes("PRIVATE_MARKER"));
  await Bun.write(channel + id + ".rollback.json", JSON.stringify(rollback));
  dropRows = true;
  const missing = await probeSyncDelivery({ ...options, timeoutMs: 850 });
  assert.deepEqual(
    [
      missing.outcome,
      missing.ready,
      missing.delivered,
      missing.committed,
      missing.cleanup,
    ],
    ["timeout", 2, 1, true, "verified"],
    JSON.stringify(missing),
  );
  assert.equal((await reader`select id from ${reader(table)}`).length, 0);
  await Bun.write(channel + id + ".missing.json", JSON.stringify(missing));
  await Bun.write(channel + id + ".json", JSON.stringify(report));
  while (!existsSync(channel + peer + ".json")) await Bun.sleep(25);
} finally {
  await app.stop(true);
  await stop?.();
  if (created) await db`drop table ${db(table)}`;
  await Promise.all([db.end({ timeout: 2 }), reader.end({ timeout: 2 })]);
  await sql?.end({ timeout: 2 });
  publisher?.close();
  sub?.close();
  clearTimeout(watchdog);
}
