import assert from "node:assert/strict";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const packages = {
  elysia: "2.0.0-rc.1",
  "@absolutejs/health": "0.7.0",
  "@absolutejs/queue": "0.16.2",
  "@absolutejs/sync": "4.5.1",
  "@absolutejs/chat": "0.1.1",
  "@absolutejs/sync-pack-mentions": "0.5.0",
};
for (const [pack, v] of Object.entries({
  comments: "0.9.0",
  chat: "0.3.0",
  notifications: "0.7.1",
})) {
  const name = "sync-pack-" + pack;
  packages["@absolutejs/" + name] = process.env.SYNC_PACKS
    ? "file:" + join(process.env.SYNC_PACKS, name + ".tgz")
    : v;
}
withConsumer("--sync-pack-comments", packages, ({ check, run, root }) => {
  for (const [p, api, args, detail] of [
    [
      "comments",
      "createManagedComments",
      "{identify,store,codec:{},authorize}",
      "verifyAdoption",
    ],
    ["comments", "createPersistentCommentsPack", "{synthetic:true}", "offline"],
    ["comments", "createCommentsPack", "{synthetic:true}", "offline"],
    ["chat", "createChatPack", "{synthetic:true}", "offline"],
    [
      "chat",
      "createManagedChat",
      "{store,scope:{tenant:'t',actor:'a'},codec:{}}",
      "verifyAdapter",
    ],
    ["chat", "createManagedChatPack", "{}", "resolve"],
    [
      "notifications",
      "createActorInbox",
      "{tenant:'t',actor:'a',store,codec:{},visibleMention:false}",
      "visibleMention",
    ],
  ]) {
    const pkg = "@absolutejs/sync-pack-" + p;
    const rows = check(
      "import {" + api + "} from '" + pkg + "';" + api + "(" + args + ")",
      ["--package", pkg, "--production"],
      1,
    );
    assert(
      rows.some((r) => r.status === "fail" && r.detail.includes(detail)),
      JSON.stringify(rows).slice(-900),
    );
  }
  run(root, [
    "-e",
    `import {createManagedComments,postgresCommentsStore} from "@absolutejs/sync-pack-comments";
import {createManagedChat,createManagedChatPack,postgresChatStore,sqliteChatStore} from "@absolutejs/sync-pack-chat";
if([createManagedComments,postgresCommentsStore,createManagedChat,createManagedChatPack,postgresChatStore,sqliteChatStore].some(f=>typeof f!=="function"))throw Error("missing entry")`,
  ]);
});
console.log("Installed managed Comments, Chat and Notifications checks passed");
