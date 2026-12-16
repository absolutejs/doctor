import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
const pack = (name, v) =>
  process.env.SYNC_PACKS
    ? "file:" + process.env.SYNC_PACKS + "/" + name + ".tgz"
    : v;
withConsumer(
  "--sync",
  {
    "@absolutejs/sync": pack("sync", "4.0.2"),
    "@absolutejs/sync-bus-pg": pack("bus-pg", "0.2.7"),
    "@absolutejs/sync-bus-redis": pack("redis", "0.1.6"),
    "@absolutejs/sync-pack-comments": "0.7.4",
    "@absolutejs/metering": "0.8.2",
    "@absolutejs/sync-yjs": "0.1.3",
    "@absolutejs/sync-loro": "0.0.7",
    "@absolutejs/sync-automerge": "0.0.7",
    "bun-types": "1.3.14",
    elysia: "2.0.0-rc.1",
    postgres: "3.4.9",
  },
  ({ check }) => {
    const calls = check(
      "import {consoleSink} from '@absolutejs/metering'; consoleSink(event)",
      ["--metering"],
    );
    assert(
      calls.some(
        (c) => c.source?.factory === "consoleSink" && c.status === "skip",
      ),
    );
    const pre =
      "import * as s from '@absolutejs/sync/engine';const e=s.createSyncEngine({});const engine=e;";
    const memory =
      pre + "const bus=s.createInMemoryClusterBus();engine.connectCluster(bus)";
    const slot = (r, api) => r.filter((c) => c.source?.api === api);
    const local = (r) => slot(r, "createInMemoryClusterBus")[0]?.status;
    const dev = check(memory);
    assert.equal(local(dev), "ok");
    assert.equal(slot(dev, "connectCluster")[0]?.status, "ok");
    assert.equal(local(check(memory, ["--sync", "--production"])), "warn");
    assert.equal(
      local(check(memory, ["--all"], 0, { NODE_ENV: "production" })),
      "warn",
    );
    assert(!check(memory, ["--sync", "--metadata-only"]).some((c) => c.source));
    const crdt =
      pre +
      "import {rgaText as text} from '@absolutejs/sync/crdt';import {yjsText} from '@absolutejs/sync-yjs';import {loroText} from '@absolutejs/sync-loro';import {automergeText} from '@absolutejs/sync-automerge';";
    const comments = check(
      crdt +
        "import {createCommentsPack} from '@absolutejs/sync-pack-comments';createCommentsPack({bodyCrdt:text})",
      ["--sync-pack-comments"],
    );
    assert(
      comments.some((c) => c.source?.slot === "bodyCrdt" && c.status === "ok"),
    );
    const fields =
      crdt +
      "engine.registerCrdt('PRIVATE_MARKER',{PRIVATE_MARKER:text,b:yjsText,c:loroText,d:automergeText})";
    assert.deepEqual(
      slot(check(fields), "registerCrdt").map((c) => c.status),
      Array(4).fill("ok"),
    );
    const fail = (code) => check(code, ["--sync"], 1);
    for (const expr of ["text()", "s.createInMemoryClusterBus()", "null"])
      assert.equal(
        slot(
          fail(crdt + "engine.registerCrdt('x',{a:text,b:" + expr + "})"),
          "registerCrdt",
        )[1].status,
        "fail",
      );
    for (const expr of ["...args", "'x',{...dynamic}", "'x',{[key]:text}"])
      assert.equal(
        slot(
          check(crdt + "engine.registerCrdt(" + expr + ")"),
          "registerCrdt",
        )[0].status,
        "skip",
      );
    assert(
      !slot(check(crdt + "other.registerCrdt('x',{a:null})"), "registerCrdt")
        .length,
    );
    const redis =
      pre +
      "import {createRedisClusterBus as bus,createRedisChannelBus as channel} from '@absolutejs/sync-bus-redis';";
    assert.equal(
      slot(
        fail(redis + "engine.connectCluster(channel({publisher,subscriber}))"),
        "connectCluster",
      )[0].status,
      "fail",
    );
    fail(redis + "engine.connectCluster(bus)");
    fail(redis + "bus({publisher})");
    const same = fail(
      redis +
        "const publisher=create();const subscriber=publisher;bus({publisher,subscriber})",
    );
    assert(
      same.some(
        (c) => c.status === "fail" && c.detail.includes("distinct clients"),
      ),
    );
    check(
      redis +
        "const publisher=create();const subscriber=create();engine.connectCluster(bus({publisher,subscriber}))",
    );
    const platform =
      pre +
      "import {createPlatformSyncRuntime as runtime} from '@absolutejs/sync/platform';runtime({configuration:{tier:'push'}";
    check(platform + "})");
    assert(
      fail(platform + ",clusterBus:s.createInMemoryClusterBus()})").some((c) =>
        c.detail.includes("configuration.tier"),
      ),
    );
    const pg =
      pre +
      "import {createPostgresClusterBus as bus} from '@absolutejs/sync-bus-pg';";
    fail(pg + "bus({})");
    assert(
      check(
        pg +
          "engine.connectCluster(bus({sql,listenerHealth:{probeTimeoutMs:0}}))",
      ).some((c) => c.status === "warn" && c.label.includes("probeTimeoutMs")),
    );
    console.log("Sync consumer passed");
  },
);
