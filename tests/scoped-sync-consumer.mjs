import assert from "node:assert/strict";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const packages = {
  elysia: "2.0.0-rc.1",
  "@absolutejs/health": "0.7.0",
  "@absolutejs/queue": "0.16.2",
  "@absolutejs/sync": "4.5.1",
  "drizzle-orm": "1.0.0-rc.6",
};
for (const [pack, v] of Object.entries({
  presence: "0.8.0",
  favorites: "0.6.0",
  triage: "0.7.0",
  utils: "0.1.8",
  notifications: "0.7.2",
})) {
  const name = "sync-pack-" + pack;
  packages["@absolutejs/" + name] = process.env.SYNC_PACKS
    ? "file:" + join(process.env.SYNC_PACKS, name + ".tgz")
    : v;
}
withConsumer("--sync-pack-presence", packages, ({ check, run, root }) => {
  for (const [p, api, args, detail] of [
    [
      "presence",
      "createManagedPresence",
      "{ttlMs:10,maxLifetimeMs:1,maxRows:0}",
      "session lifetime",
    ],
    ["presence", "createPresencePack", "{synthetic:true}", "offline"],
    [
      "favorites",
      "createManagedFavorites",
      "{store,codec:{}}",
      "verifyAdoption",
    ],
    ["favorites", "createFavoritesPack", "{synthetic:true}", "offline"],
    ["triage", "createManagedTriage", "{store,codec:{}}", "activity"],
    ["triage", "createTriagePack", "{synthetic:true}", "offline"],
    ["triage", "createTriageWake", "{store,agency:false}", "confirmed"],
    ["utils", "postgresScopedStore", "{}", "transaction"],
  ]) {
    const pkg = "@absolutejs/sync-pack-" + p;
    const rows = check(
      "import {" + api + "} from '" + pkg + "';" + api + "(" + args + ")",
      ["--package", pkg, "--production"],
      1,
    );
    assert(
      rows.some((r) => r.status === "fail" && r.detail.includes(detail)),
      JSON.stringify(rows).slice(-800),
    );
  }
  run(root, [
    "-e",
    `import {createManagedPresence} from "@absolutejs/sync-pack-presence"
import {createManagedTriage,createTriageWake} from "@absolutejs/sync-pack-triage"
import {createManagedFavorites} from "@absolutejs/sync-pack-favorites"
import {postgresScopedStore,SCOPED_SCHEMA} from "@absolutejs/sync-pack-utils"
import {drizzleScopedStore} from "@absolutejs/sync-pack-utils/drizzle"
import {postgresInboxStore,INBOX_SCHEMA} from "@absolutejs/sync-pack-notifications"
if(INBOX_SCHEMA!==SCOPED_SCHEMA||postgresInboxStore!==postgresScopedStore||[createManagedPresence,createManagedTriage,createTriageWake,createManagedFavorites,drizzleScopedStore].some(f=>typeof f!=="function"))throw Error("missing or duplicated entry")`,
  ]);
});
console.log(
  "Scoped Sync installed checks and shared Notifications store passed",
);
