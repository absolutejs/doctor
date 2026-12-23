import { factoryReview } from "./factoryReview.js";
import { absent, type ImportedCall, type SourceLocation } from "./source.js";
const packs = new Map<string, [number, string[]]>([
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
  if (api === "createManagedDigest") {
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
