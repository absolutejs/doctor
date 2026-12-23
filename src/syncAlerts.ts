import { factoryReview } from "./factoryReview.js";
import { absent, type ImportedCall, type SourceLocation } from "./source.js";
const packs = new Map<string, [number, string[]]>([
  [
    "@absolutejs/sync-pack-chat",
    [
      3,
      [
        "createManagedChat",
        "createManagedChatPack",
        "createChatPack",
        "refreshChatHistory",
        "ingestChatPage",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-comments",
    [
      9,
      [
        "createManagedComments",
        "createCommentsPack",
        "createInMemoryCommentsStore",
        "createPersistentCommentsPack",
        "postgresCommentsStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-digest",
    [
      5,
      ["createDigestPack", "createManagedDigest", "createInMemoryDigestStore"],
    ],
  ],
  [
    "@absolutejs/sync-pack-mentions",
    [
      5,
      [
        "createMentionsPack",
        "createManagedMentions",
        "createInMemoryMentionsStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-notifications",
    [
      7,
      [
        "createNotificationsPack",
        "createPersistentNotificationsPack",
        "createInMemoryNotificationsStore",
        "createActorInbox",
        "createManagedNotificationsPack",
        "postgresInboxStore",
      ],
    ],
  ],
]);
export function alertApis(pkg: string): [string, string[]][] {
  const p = packs.get(pkg);
  return p ? [[pkg, p[1]]] : [];
}
export function inspectAlerts(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  const p = packs.get(pkg);
  if (
    !p ||
    call.method ||
    call.from !== pkg ||
    !p[1].includes(call.name) ||
    (version?.startsWith("0.") && Number(version.split(".")[1]) < p[0])
  )
    return;
  const { api, text, get, object, callback, errors, prod, finish } =
    factoryReview(call, loc, pkg, production, "sync-alerts");
  if (api === "createManagedComments" || api === "createManagedChat") {
    object("store");
    if (get("store.durable") === false) errors.add("Use a durable store");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    callback("authorize");
    if (api === "createManagedComments") {
      for (const name of [
        "identify",
        "inbox",
        "verifyAdoption",
        "resolveMention",
      ])
        callback(name);
      callback("joinAuthor", true);
      callback("email", true);
      const k = get("topK");
      if (
        typeof k === "number" &&
        (!Number.isSafeInteger(k) || k < 1 || k > 100)
      )
        errors.add("Use topK from 1 to 100");
    } else {
      if (object("scope"))
        for (const name of [
          "tenant",
          "actor",
          "provider",
          "connectionId",
          "revision",
        ])
          text("scope." + name);
      callback("verifyAdapter");
      callback("verifyReview");
    }
  } else if (api === "createManagedChatPack") callback("resolve");
  else if (api === "postgresCommentsStore") callback("transaction");
  else if (api === "refreshChatHistory" || api === "ingestChatPage") {
    if (prod)
      errors.add(
        "Use managed Chat. Legacy page functions are offline fixtures",
      );
  } else if (api === "createManagedDigest") {
    text("kind");
    object("inbox");
    object("store");
    callback("build");
    if (object("schedule")) {
      text("schedule.id");
      text("schedule.configuration");
      object("schedule.agency");
      object("schedule.store");
      callback("schedule.authorize");
      callback("schedule.verifyReview");
      callback("schedule.enqueue", true);
      if (get("schedule.synthetic") !== absent)
        errors.add("Use durable Queue scheduling with Agency");
    }
  } else if (api === "createManagedMentions") {
    text("kind");
    callback("verifySource");
    callback("resolve");
    callback("compose");
  } else if (api === "createActorInbox") {
    text("tenant");
    text("actor");
    object("store");
    callback("permission");
    callback("visibleMention", true);
    callback("verify");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    if (get("email") !== absent && object("email")) {
      object("email.adapter");
      object("email.protection");
      if (object("email.preferences")) {
        callback("email.preferences.prepare");
        callback("email.preferences.verify");
      }
    }
  } else if (api === "postgresInboxStore") callback("transaction");
  else if (api === "createManagedNotificationsPack") {
    text("table");
    callback("resolve");
  } else if (api === "createDigestPack" && get("dryRun") === true) {
    callback("buildDigest");
    callback("listActors");
  } else if (prod || get("synthetic") !== true)
    errors.add(
      "Use the managed factory for live delivery. Restrict synthetic callbacks to offline fixtures",
    );
  return finish();
}
