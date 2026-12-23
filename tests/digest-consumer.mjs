import assert from "node:assert/strict";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const packages = {
  elysia: "2.0.0-rc.1",
  "@absolutejs/health": "0.7.0",
  "@absolutejs/sync": "4.5.1",
  "@absolutejs/queue": "0.16.2",
};
for (const [name, version] of Object.entries({
  "sync-pack-notifications": "0.7.0",
  "sync-pack-digest": "0.5.0",
  "sync-pack-mentions": "0.5.0",
  dispatch: "0.14.1",
  reliability: "0.2.4",
})) {
  packages["@absolutejs/" + name] = process.env.SYNC_PACKS
    ? "file:" + join(process.env.SYNC_PACKS, name + ".tgz")
    : version;
}
withConsumer("--sync-pack-notifications", packages, ({ check, run, root }) => {
  for (const [pack, api, args, detail] of [
    [
      "notifications",
      "createActorInbox",
      "{tenant:'t',actor:'a',store,codec:{},email:{preferences:{}}}",
      "codec.seal",
    ],
    [
      "digest",
      "createManagedDigest",
      "{kind:'x',store,inbox,build:async()=>null,schedule:{}}",
      "agency",
    ],
    [
      "mentions",
      "createManagedMentions",
      "{kind:'x',resolve,compose}",
      "verifySource",
    ],
    ["mentions", "createMentionsPack", "{synthetic:true}", "offline"],
    [
      "notifications",
      "createPersistentNotificationsPack",
      "{synthetic:true}",
      "offline",
    ],
    ["digest", "createDigestPack", "{send:async()=>{}}", "offline"],
  ]) {
    const pkg = "@absolutejs/sync-pack-" + pack;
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
    `import {createManagedDigest} from "@absolutejs/sync-pack-digest";import {createManagedMentions} from "@absolutejs/sync-pack-mentions";import {createActorInbox} from "@absolutejs/sync-pack-notifications";if([createManagedDigest,createManagedMentions,createActorInbox].some(f=>typeof f!=="function"))throw Error("missing entry")`,
  ]);
});
console.log("Installed Sync notifications, mentions, digest and Doctor passed");
