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
  [
    sync + "/engine",
    [
      "defineReactiveQuery",
      "createSyncEngine",
      poll,
      "createManagedSyncTask",
      "createSyncCheckpoint",
      "createPostgresCheckpointStore",
      "createSyntheticCheckpointStore",
    ],
  ],
  [sync + "/scheduled", ["scheduled"]],
  [sync + "/mysql", [poll]],
  [sync + "/sqlite", [poll]],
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
  if (call.method || !rules.get(call.from)?.includes(call.name)) return;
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
