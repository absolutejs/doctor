// Copied to the isolated consumer so both replicas use the installed packages.
import { createSyncEngine } from "@absolutejs/sync/engine";
import { createRedisClusterBus } from "@absolutejs/sync-bus-redis";
import { createPostgresClusterBus } from "@absolutejs/sync-bus-pg";
import postgres from "postgres";
import { existsSync } from "node:fs";

const [transport, channel, id] = process.argv.slice(2);
const peer = id === "A" ? "B" : "A";
const engine = createSyncEngine({
  instanceId: id,
  respondToClusterProbes: true,
});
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
let stop;
try {
  stop = await engine.connectCluster(bus);
  await Bun.write(channel + id, "ready");
  while (!existsSync(channel + peer)) await Bun.sleep(25);
  const report = await engine.probeCluster({
    expectedPeers: [peer],
    timeoutMs: 1000,
  });
  await Bun.write(channel + id + ".json", JSON.stringify(report));
  while (!existsSync(channel + peer + ".json")) await Bun.sleep(25);
} finally {
  await stop?.();
  await sql?.end({ timeout: 2 });
  publisher?.close();
  sub?.close();
  clearTimeout(watchdog);
}
