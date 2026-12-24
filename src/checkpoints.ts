import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const sync = "@absolutejs/sync";
const poll = "createPollingChangeSource";
const rules = new Map<string, string[]>([
  [sync, ["syncCdc"]],
  [sync + "/platform", ["createPlatformSyncRuntime"]],
  [sync + "-bus-pg", ["createPostgresClusterBus"]],
  [sync + "-bus-redis", ["createRedisClusterBus"]],
  [
    sync + "/engine",
    [
      "createTransactionalCdc",
      "createCdcHandler",
      "syncCdc",
      "createTableRevisionSource",
      "createJournalConsumer",
      "defineDocument",
      "defineReactiveQuery",
      "createSyncEngine",
      poll,
      "createManagedSyncTask",
      "createSyncCheckpoint",
      "createPostgresCheckpointStore",
      "createSyntheticCheckpointStore",
    ],
  ],
  [
    sync + "/client",
    [
      "createCollaborativeText",
      "openSyncSession",
      "createSyncClient",
      "runHeadlessSync",
      "createSyncCollection",
      "syncStore",
      "installSyncClientRuntimeTransport",
      "quarantineSyncNamespace",
      "reviewSyncOperation",
    ],
  ],
  [sync + "/client/headless", ["runHeadlessSync"]],
  [
    sync + "-capacitor",
    [
      "createCapacitorSyncLocalStore",
      "configureCapacitorBackgroundSync",
      "runCapacitorSyncWorker",
    ],
  ],
  [sync + "-capacitor/server", ["createNativeSyncBroker"]],
  [
    sync + "-expo",
    [
      "createExpoSyncLocalStore",
      "createExpoSyncBridgeHost",
      "createExpoManagedSyncBridge",
    ],
  ],
  [
    sync + "-expo/bridge",
    ["createExpoSyncBridgeHost", "createExpoManagedSyncBridge"],
  ],
  [sync + "-expo/client", ["createExpoSyncBridgeLocalStore"]],
  [
    sync + "/postgres",
    [
      "postgresChangeSource",
      "postgresNotifyTrigger",
      "parseNotification",
      "createPostgresTableRevisionSource",
      "createPostgresChangeJournal",
      "createPostgresDocumentStore",
      "createPostgresSessionFence",
      "createPostgresMutationRunner",
      "reviewPostgresReceipt",
    ],
  ],
  [sync + "/scheduled", ["scheduled"]],
  [
    sync + "/mysql",
    [
      poll,
      "mysqlBinlogChangeSource",
      "normalizeBinlogEvent",
      "mysqlChangelogSchema",
      "createTableRevisionSource",
      "createMysqlChangeJournal",
    ],
  ],
  [
    sync + "/sqlite",
    [
      poll,
      "sqliteChangelogSchema",
      "createTableRevisionSource",
      "createSqliteChangeJournal",
    ],
  ],
  [
    "@absolutejs/rag",
    [
      "createRAGSyncManager",
      "adoptRAGSyncSource",
      "createManagedRAGTask",
      "createRAGSourceSchedule",
      "createRAGSyncScheduler",
    ],
  ],
]);
export const checkpointApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export function inspectCheckpoint(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  const connects =
    call.method === "connectCluster" &&
    call.name === "createSyncEngine" &&
    call.from === sync + "/engine";
  if ((call.method && !connects) || !rules.get(call.from)?.includes(call.name))
    return;
  const {
    api,
    prod,
    errors,
    warnings,
    pending,
    finish,
    callback,
    text,
    get,
    required,
    object,
    limit,
  } = factoryReview(call, loc, pkg, production, "checkpoint");
  const modern = version && Bun.semver.satisfies(version, ">=4.11.0");
  if (
    [
      "postgresChangeSource",
      "postgresNotifyTrigger",
      "parseNotification",
      "mysqlBinlogChangeSource",
      "normalizeBinlogEvent",
      "mysqlChangelogSchema",
      "sqliteChangelogSchema",
      "syncCdc",
    ].includes(api)
  ) {
    if (api === "syncCdc" && !prod && get("synthetic") === true)
      return finish();
    const message =
      "Use transactional CDC or reviewed table revisions and createCdcHandler. Legacy row delivery cannot establish complete commits";
    if (modern || prod) errors.add(message);
    else warnings.add(message);
    return finish();
  }
  if (
    api === "createTransactionalCdc" ||
    api === "createCdcHandler" ||
    api === "createTableRevisionSource" ||
    api === "createPostgresTableRevisionSource"
  ) {
    if (!modern && version)
      errors.add("Upgrade to Sync 4.11 with a verified baseline");
    if (api === "createTransactionalCdc") {
      required("journal");
      text("schemaRevision");
      callback("verifySchema");
      object("keys");
      pending.add(
        "verify exact before and after images and one append in the source transaction",
      );
    } else if (api === "createCdcHandler") {
      callback("resolve");
      callback("recheck");
      limit("intervalMs", 100);
      const n = get("intervalMs");
      if (typeof n === "number" && n > 30000)
        errors.add("Keep intervalMs at or below 30000");
      pending.add(
        "verify whole-stream access, CSRF checks and exact consumer binding",
      );
    } else {
      if (get("reconcileMs") !== absent)
        errors.add("Use bounded journalPollMs on the managed engine");
      for (const k of ["read", "authorize", "verifyReview"]) callback(k);
      required("store");
      required("tables");
      if (get("store.durable") === false)
        errors.add("Require durable revision checkpoints");
      if (object("scope"))
        for (const k of [
          "account",
          "source",
          "configuration",
          "target",
          "tenant",
        ])
          text("scope." + k);
      pending.add(
        "verify schema checks, complete revision snapshots and offline adoption per replica",
      );
    }
    return finish();
  }
  if (api === "createSyncEngine" && get("revisions") !== absent) {
    if (!modern && version) errors.add("Upgrade for managed table revisions");
    required("journal");
  }
  if (connects || api === "createPlatformSyncRuntime") {
    if (
      !version ||
      !Bun.semver.satisfies(version, ">=4.10.0") ||
      (!connects && get("clusterBus") === absent)
    )
      return;
    const value = (k: string) =>
      connects ? call.receiverLiteral?.(k) : get("engineOptions." + k);
    if (value("syntheticCluster") === true) {
      if (prod) errors.add("Direct cluster rows are for offline fixtures only");
    } else
      for (const k of [
        "journal",
        "sessionKey",
        "authorizeSession",
        "journalTenant",
      ]) {
        const v = value(k);
        if (v === absent || v === null || v === false)
          errors.add("Live replicas require " + k);
      }
    pending.add(
      "verify the journal shares a transaction with all writes and permission changes",
    );
    return finish();
  }
  if (api === "createPostgresClusterBus" || api === "createRedisClusterBus") {
    if (get("syntheticCluster") === true && prod)
      errors.add("Synthetic cluster transport is restricted to fixtures");
    else if (
      api === "createPostgresClusterBus" &&
      get("spill") === "always" &&
      version &&
      Bun.semver.satisfies(version, ">=0.4.0")
    )
      warnings.add(
        "Live clusters ignore spill settings and use journal wakeups",
      );
    else return;
    return finish();
  }
  if (api === "createSyncEngine") {
    if (prod && get("syntheticCluster") === true)
      errors.add("Direct cluster rows are for offline fixtures only");
    if (
      get("journal") !== absent ||
      get("journalTenant") !== absent ||
      get("journalPollMs") !== absent
    ) {
      if (version && !Bun.semver.satisfies(version, ">=4.10.0"))
        errors.add("Upgrade to Sync 4.10 before connecting live replicas");
      if (object("journal")) {
        for (const method of ["append", "bounds", "next"])
          callback("journal." + method);
        if (get("journal.durable") !== true)
          errors.add("A durable journal is required");
      }
      for (const k of ["journalTenant", "sessionKey", "authorizeSession"])
        callback(k);
      limit("journalPollMs", 10);
      const interval = get("journalPollMs");
      if (typeof interval === "number" && interval > 30000)
        errors.add("Keep journalPollMs at or below 30000");
      pending.add(
        "verify tenant isolation, transaction-bound grant invalidation and fresh scoped reads on every replica",
      );
    }
  }
  if (
    api === "createMysqlChangeJournal" ||
    api === "createSqliteChangeJournal" ||
    api === "createPostgresChangeJournal" ||
    api === "createJournalConsumer"
  ) {
    if (version && !Bun.semver.satisfies(version, ">=4.10.0"))
      errors.add("Upgrade to Sync 4.10 and verify a fresh journal baseline");
    if (
      (api === "createMysqlChangeJournal" ||
        api === "createSqliteChangeJournal") &&
      version &&
      !modern
    )
      errors.add("Upgrade for transactional journals");
    const pg = api !== "createJournalConsumer";
    if (pg) {
      callback("transaction");
      callback("query");
    } else {
      required("tenant");
      required("stream");
      if (get("durable") === false) errors.add("Require a durable journal");
    }
    for (const key of pg
      ? ["tenant", "stream", "codec", "codec.seal", "codec.open"]
      : [
          "consumer",
          "account",
          "configuration",
          "store",
          "authorize",
          "verifyReview",
        ]) {
      const v = call.argumentLiteral?.(1, key);
      if (
        v === absent ||
        v === null ||
        v === false ||
        (typeof v === "string" && !v.trim())
      )
        errors.add("Provide " + key);
    }
    if (call.argumentLiteral?.(1, "store.durable") === false)
      errors.add("Use protected durable checkpoints");
    pending.add(
      pg
        ? "verify authenticated encryption and journal writes in the business transaction"
        : "verify whole-stream authorization, reviewed baseline, complete batch acknowledgement and gap recovery",
    );
    return finish();
  }
  if (
    api === "createSyncEngine" &&
    get("syntheticCollaboration") === true &&
    prod
  )
    errors.add("Synthetic collaboration is restricted to offline fixtures");
  if (
    [
      "defineDocument",
      "createCollaborativeText",
      "createPostgresDocumentStore",
    ].includes(api) &&
    version &&
    !Bun.semver.satisfies(version, ">=4.9.0")
  )
    errors.add("Upgrade to Sync 4.9 after reviewed document migration");
  if (api === "defineDocument") {
    text("collection");
    required("adapter");
    if (object("store"))
      for (const k of ["read", "lock", "save"]) callback("store." + k);
    callback("authorize");
    callback("tenant");
    callback("verifyText");
    pending.add(
      "verify transaction locks, deletion fences and independent visible text evidence",
    );
    return finish();
  }
  if (api === "createCollaborativeText") {
    if (get("synthetic") === true) {
      if (prod) errors.add("Synthetic editor is offline only");
      return finish();
    }
    object("session");
    text("id");
    text("collection");
    callback("onStorageError");
    for (const k of ["mutation", "replica", "keyField", "params"])
      if (get(k) !== absent) errors.add("Remove legacy " + k);
    if (get("field") !== "body" && get("field") !== unknown)
      errors.add("Require the body field");
    pending.add(
      "verify fresh openDocumentSession, protected drafts and scoped recovery",
    );
    return finish();
  }
  if (
    call.from.startsWith(sync + "/client") ||
    pkg === sync + "-expo" ||
    pkg === sync + "-capacitor"
  ) {
    const offline =
      get("synthetic") === true || get("durable.synthetic") === true;
    if (offline && prod)
      errors.add("Synthetic sessions are offline fixtures only");
    if (pkg !== sync) {
      if (
        api === "createNativeSyncBroker" ||
        api === "createExpoManagedSyncBridge"
      ) {
        text("origin");
        const origin = get("origin");
        if (
          typeof origin === "string" &&
          !/^https:\/\/[a-z0-9.-]+$/.test(origin)
        )
          errors.add("Require an exact HTTPS origin");
        callback("authorize");
        if (api === "createNativeSyncBroker") {
          for (const k of ["authenticate", "issue", "consume", "dispatch"])
            callback(k);
          pending.add(
            "verify atomic single-use leases and exact server receipt binding",
          );
        } else {
          for (const k of ["session", "signal", "routes"]) required(k);
          callback("emit");
          pending.add(
            "verify native frame identity, navigation cancellation and output projection",
          );
        }
      } else if (api === "runCapacitorSyncWorker") {
        required("session");
        pending.add("verify current session and scoped endpoint on every wake");
      } else if (api.startsWith("createExpoSyncBridge")) {
        if (!offline || prod)
          errors.add("Raw WebView storage is for synthetic fixtures only");
      } else if (api === "configureCapacitorBackgroundSync") {
        if (prod)
          errors.add(
            "Use a managed session worker instead of the legacy background sender",
          );
      } else if (
        prod &&
        [absent, null, false].some((value) => value === get("protection"))
      )
        errors.add("Provide protected SQLite persistence");
      else if (prod) pending.add("verify protected native storage at runtime");
    } else if (api === "openSyncSession") {
      for (const k of ["store", "namespace", "signal", "readUntil"])
        required(k);
      callback("verify");
      if (object("identity"))
        for (const key of [
          "tenant",
          "actor",
          "account",
          "permissionRevision",
          "sessionId",
        ])
          text("identity." + key);
      const retry = get("retry");
      if (
        retry !== absent &&
        retry !== unknown &&
        retry !== "review" &&
        retry !== "durable-receipts"
      )
        errors.add("Unknown Sync retry policy");
      if (retry === "durable-receipts")
        pending.add("atomic server receipt retention and exact account scope");
      if (typeof get("readUntil") === "number")
        errors.add("Derive readUntil from a bounded verified lease");
    } else if (api === "quarantineSyncNamespace") {
      required("store");
      required("namespace");
      if (object("review")) {
        for (const k of ["operator", "reason", "evidence"]) text("review." + k);
        if (get("review.stopped") !== true)
          errors.add("Require stopped writers before migration");
      }
    } else if (api === "reviewSyncOperation") {
      callback("verify");
      for (const k of [
        "namespace",
        "operationId",
        "operator",
        "reason",
        "evidence",
        "outcome",
      ])
        text(k);
    } else if (api === "createSyncCollection" || api === "syncStore") {
      if ((get("cache") !== absent || get("storage") !== absent) && !offline)
        errors.add(
          "Move legacy persistence to createSyncClient with a managed session",
        );
    } else if (!offline) {
      const bg = api === "runHeadlessSync";
      if (bg || (get("durable") !== absent && object("durable"))) {
        for (const k of ["store", "namespace", "session"]) {
          const key = (bg ? "" : "durable.") + k;
          if (required(key) && get(key) === false) errors.add("Invalid " + key);
        }
        pending.add("verify session ownership and expiry");
      }
    }
    return finish();
  }
  if (call.from === sync + "/postgres") {
    if (api === "reviewPostgresReceipt") {
      if (prod)
        warnings.add(
          "Review every historical receipt offline with stopped writers and independent evidence. Permanently fence unverifiable inputs",
        );
    } else {
      callback("transaction");
      callback("query");
      pending.add(
        "verify the same transaction holds the current grant lock through commit and replay",
      );
    }
    return finish();
  }
  if (
    api === "createSyncEngine" &&
    (get("sessionKey") !== absent || get("authorizeSession") !== absent)
  ) {
    if (version && !Bun.semver.satisfies(version, ">=4.8.0"))
      errors.add(
        "Upgrade managed servers to Sync 4.8 after offline receipt review",
      );
    callback("sessionKey");
    callback("authorizeSession");
    if (get("durableMutations") !== absent) {
      if (object("durableMutations")) {
        for (const k of ["scope", "run", "fence"])
          callback("durableMutations." + k);
      }
      pending.add(
        "verify transaction locks, replay verification and completed offline receipt review",
      );
    } else
      warnings.add(
        "Read-only managed engine. Writes require durableMutations with scope, run and fence",
      );
    pending.add(
      "verify current identity, room and resource permission, idle checks and invalidation across replicas",
    );
  }
  if (api === "createSyncEngine" || api === "defineReactiveQuery") {
    if (version && /^([0-3]\.|4\.[0-5]\.)/.test(version)) {
      if (prod)
        warnings.add(
          "Upgrade to Sync 4.6 before relying on reactive isolation",
        );
      return finish();
    }
    if (api === "createSyncEngine") {
      limit("reactiveRecheckMs", 10);
      const interval = get("reactiveRecheckMs");
      if (typeof interval === "number" && interval > 60000)
        errors.add("Keep reactiveRecheckMs at or below 60000");
      if (get("reactiveCache") !== absent && object("reactiveCache")) {
        limit("reactiveCache.max", 0);
        limit("reactiveCache.ttlMs", 0);
      }
    } else {
      callback("run");
      callback("key");
      callback("authorize", true);
      callback("accessScope", true);
      if (get("authorize") === absent && prod)
        warnings.add("Verify public access or enforce live permission checks");
      if (get("accessScope") !== absent) {
        const fields = call.members?.("accessScope", "returned");
        if (fields) {
          for (const key of ["scope", "permissionRevision"]) {
            const field = fields.find((f) => f.name === key)?.literal("$self");
            if (
              field !== unknown &&
              (typeof field !== "string" || !field.trim())
            )
              errors.add("Return nonblank " + key + " from accessScope");
          }
          const shared = fields
            .find((f) => f.name === "share")
            ?.literal("$self");
          if (
            shared !== unknown &&
            shared !== undefined &&
            typeof shared !== "boolean"
          )
            errors.add("Use a boolean for share");
        }
        pending.add(
          "verify trusted scope and permissionRevision for each subscriber before sharing",
        );
      }
    }
    return finish();
  }
  if (
    ["scheduled", "createRAGSourceSchedule", "createRAGSyncScheduler"].includes(
      api,
    )
  ) {
    if (prod)
      warnings.add(
        "Local triggers can overlap across replicas. Use Queue managed schedules for durable ownership and verify occurrence recovery",
      );
    if (api === "createRAGSyncScheduler") {
      required("manager");
      required("schedules");
    }
    if (api === "scheduled") required("engine");
    if (api === "createRAGSourceSchedule") {
      text("sourceId");
      callback("enqueue");
    }
    return finish();
  }
  if (api === "createManagedSyncTask" || api === "createManagedRAGTask") {
    if (
      !version ||
      !Bun.semver.satisfies(version, pkg === sync ? ">=4.5.1 <5" : ">=0.40.1")
    )
      errors.add("Upgrade for managed scheduling");
    for (const key of ["tenant", "id", "configuration"]) text(key);
    if (api === "createManagedSyncTask") {
      object("engine");
      callback("run");
      callback("lookup");
    } else {
      object("manager");
      text("sourceId");
      if (get("handoff") !== absent && object("handoff")) {
        callback("handoff.enqueue");
        callback("handoff.authorizeJob");
      }
    }
    return finish();
  }
  if (
    !version ||
    !Bun.semver.satisfies(version, pkg === sync ? ">=4.5.0 <5" : ">=0.40.0")
  )
    errors.add("Upgrade for durable sync checkpoints");
  function yes(key: string) {
    if (get(key) === unknown) pending.add(key);
    else if (get(key) !== true) errors.add("Require " + key);
  }
  function removed(key: string) {
    if (get(key) === unknown) pending.add(key);
    else if (get(key) !== absent) errors.add("Remove " + key);
  }
  function bound(key: string, max: number, min = 0) {
    limit(key, min);
    const value = get(key);
    if (typeof value === "number" && value > max) errors.add("Reduce " + key);
  }
  const synthetic = get("synthetic");
  if (prod && (synthetic === true || api === "createSyntheticCheckpointStore"))
    errors.add("Synthetic checkpoints cannot coordinate production workers");
  if (synthetic === unknown) pending.add("synthetic");
  switch (api) {
    case "createSyntheticCheckpointStore":
      yes("synthetic");
      break;
    case "createSyncCheckpoint":
      if (object("scope"))
        for (const field of [
          "tenant",
          "source",
          "target",
          "account",
          "configuration",
        ])
          text("scope." + field);
      if (object("store")) {
        if (prod || synthetic !== true) yes("store.durable");
        callback("store.read");
        callback("store.commit");
      }
      for (const name of ["authorize", "verifyReview", "validate"])
        callback(name);
      callback("verifyNoEffect", true);
      break;
    case "createPostgresCheckpointStore":
      callback("query");
      if (object("codec")) {
        callback("codec.seal");
        callback("codec.open");
      }
      break;
    case poll:
      removed("startSeq");
      callback("poll");
      object("checkpoint");
      bound("intervalMs", 2147483647, 1);
      limit("maxRows");
      callback("lookup", true);
      callback("onProcessed", true);
      if (get("receiver") !== absent && object("receiver")) {
        yes("receiver.durableIdempotency");
        callback("receiver.accept");
        removed("onProcessed");
      }
      break;
    case "createRAGSyncManager":
      required("sources");
      required("collection");
      if (synthetic !== true) {
        text("tenant");
        callback("checkpoint");
        removed("loadState");
        removed("saveState");
        bound("retryAttempts", 10);
        bound("retryDelayMs", 60000);
      }
      break;
    case "adoptRAGSyncSource":
      object("checkpoint");
      object("baseline");
      object("source");
      text("actor");
      text("evidence");
      yes("workersStopped");
      break;
  }
  return finish();
}
