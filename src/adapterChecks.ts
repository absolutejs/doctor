import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

// These options belong to the published constructors, not to the manifest
// templates that may build a client before invoking them.
const factories = new Map<string, string[]>([
  ["audit-postgres", ["createDrizzleAuditSink", "createPostgresAuditSink"]],
  ["audit-s3", ["createS3AuditSink"]],
  ["errors-postgres", ["createDrizzleIssueStore", "createPostgresIssueStore"]],
  [
    "vulnerabilities-postgres",
    ["createDrizzleVulnerabilityStore", "createPostgresVulnerabilityStore"],
  ],
  ["vulnerabilities-worker", ["createVulnerabilityIntelligenceWorker"]],
  ["commerce-machines", ["createMachineRegistry"]],
  [
    "crm",
    [
      "createPostgresCRMTokenStore",
      "createPostgresCRMLocalEntityStore",
      "createPostgresCRMSyncQueue",
    ],
  ],
  ["dataset-sec-edgar", ["secEdgarSource"]],
  ["meeting", ["createBufferMeetingSourceFactory"]],
  ["meeting-discord", ["createDiscordMeetingSourceFactory"]],
  ["meeting-recall", ["createRecallMeetingSourceFactory"]],
  ["onchain", ["localAdapter"]],
  ["onchain-base", ["baseAdapter"]],
  ["queue-postgres/postgres", ["createPostgresJobStore"]],
  ["queue-postgres/neon", ["createNeonJobStore"]],
  ["queue-redis", ["createRedisJobStore"]],
  ["rag-pinecone", ["createPineconeStore"]],
  ["rag-postgres", ["createPostgresRAGStore"]],
  ["rag-sqlite", ["createSQLiteRAGStore"]],
  ["rules", ["createMemoryRuleStore"]],
  ["sync-pubsub", ["createPubSubReaction"]],
]);
const scope = "@absolutejs/";
export function adapterApis(pkg: string): [string, string[]][] {
  if (!pkg.startsWith(scope)) return [];
  const name = pkg.slice(scope.length);
  return [...factories]
    .filter(([path]) => path === name || path.startsWith(name + "/"))
    .map(([path, apis]) => [scope + path, apis]);
}

export function inspectAdapter(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (
    call.method ||
    !call.from.startsWith(scope) ||
    !factories.get(call.from.slice(scope.length))?.includes(call.name)
  )
    return;
  const {
    api,
    prod,
    errors,
    warnings,
    pending,
    get,
    required,
    object,
    text,
    limit,
    callback,
    finish,
  } = factoryReview(call, loc, pkg, production, "adapter-options");
  function optionalText(key: string) {
    if (get(key) !== absent) text(key);
  }
  function list(key: string) {
    if (call.isArray?.(key)) return true;
    if (get(key) === unknown && !call.objectLiteral?.(key)) pending.add(key);
    else errors.add("Supply an array for " + key);
    return false;
  }
  function choice(key: string, allowed: string[]) {
    const v = get(key);
    if (v === unknown) pending.add(key);
    else if (typeof v !== "string" || !allowed.includes(v))
      errors.add("Check " + key + " against supported values");
  }
  function dependency(key: string) {
    if (get(key) !== unknown || call.isArray?.(key))
      errors.add("Supply " + key);
    else if (!call.objectLiteral?.(key)) pending.add(key);
  }
  if (api === "createMemoryRuleStore") {
    list("$self");
    if (prod)
      warnings.add(
        "Memory rules are process-local. Verify rule persistence across restarts",
      );
    return finish();
  }
  if (call.invalidOptions) errors.add("Supply an options object");
  switch (api) {
    case "createPostgresAuditSink":
    case "createPostgresIssueStore":
    case "createPostgresVulnerabilityStore": {
      callback("sql");
      if (api === "createPostgresAuditSink") {
        const name = get("table");
        if (name === unknown) pending.add("table");
        else if (
          name !== absent &&
          (typeof name !== "string" ||
            !/^[a-zA-Z_][a-zA-Z0-9_]{0,52}$/.test(name))
        )
          errors.add("Use an audit table identifier of at most 53 characters");
      }
      break;
    }
    case "createDrizzleAuditSink":
    case "createDrizzleIssueStore":
      object("db");
      break;
    case "createDrizzleVulnerabilityStore":
      object("$self");
      break;
    case "createS3AuditSink": {
      callback("put");
      callback("keyFor", true);
      limit("maxBatchSize");
      limit("maxBatchBytes");
      limit("flushIntervalMs", 0);
      const interval = get("flushIntervalMs");
      if (typeof interval === "number" && interval > 2147483647)
        errors.add("Use a timer interval within the signed 32-bit range");
      break;
    }
    case "createMachineRegistry":
      if (get("owned") !== absent && list("owned")) {
        const items = call.members?.("owned", "list");
        if (!items) pending.add("owned");
        for (const item of items ?? []) {
          const id = item.literal("$self");
          if (id === unknown) pending.add("owned");
          else if (typeof id !== "string" || !id.trim())
            errors.add("Supply nonblank machine IDs");
        }
      }
      if (get("custom") !== absent) list("custom");
      break;
    case "createPostgresCRMTokenStore":
    case "createPostgresCRMLocalEntityStore":
    case "createPostgresCRMSyncQueue":
      callback("query");
      if (api === "createPostgresCRMSyncQueue") {
        limit("defaultMaxAttempts");
        limit("retryBackoffMs", 0);
        const jobs = get("jobsTable");
        if (typeof jobs === "string" && jobs === get("changesTable"))
          errors.add("Use separate jobs and changes tables");
      }
      break;
    case "secEdgarSource":
      optionalText("userAgent");
      limit("timeoutMs");
      limit("maxFilings");
      callback("fetch", true);
      break;
    case "createBufferMeetingSourceFactory":
      dependency("pcm");
      if (object("format")) {
        required("format.sampleRateHz");
        limit("format.sampleRateHz");
      }
      limit("chunkMs");
      break;
    case "createDiscordMeetingSourceFactory":
      text("guildId");
      if (get("client") === absent) text("token");
      else object("client");
      limit("readyTimeoutMs");
      limit("leaveWhenAloneMs", 0);
      break;
    case "createRecallMeetingSourceFactory":
      text("websocketUrl");
      if (get("client") === absent) text("apiKey");
      else object("client");
      if (
        call.objectLiteral?.("outputMedia") &&
        (get("enableSpeak") === true || call.objectLiteral?.("enableSpeak"))
      )
        errors.add("Choose output media or automatic audio output");
      break;
    case "localAdapter":
      optionalText("file");
      if (prod)
        warnings.add(
          "The local adapter simulates ownership. Confirm this is a development fixture",
        );
      break;
    case "baseAdapter":
      optionalText("rpcUrl");
      optionalText("contract");
      if (version === "0.0.4")
        warnings.add(
          "Base 0.0.4 lacks live wallet, attestation and mint operations. Verify the implementation before use",
        );
      break;
    case "createPostgresJobStore":
    case "createNeonJobStore": {
      const key = api === "createNeonJobStore" ? "pool" : "client";
      if (get(key) === absent) text("connectionString");
      else dependency(key);
      dependency("jobs");
      break;
    }
    case "createRedisJobStore":
      object("client");
      optionalText("keyPrefix");
      break;
    case "createPineconeStore":
      if (object("vector")) {
        choice("vector.provider", ["pinecone"]);
        required("vector.dimensions");
        limit("vector.dimensions");
      }
      if (get("client") === absent) {
        text("indexName");
        optionalText("apiKey");
      } else object("client");
      break;
    case "createPostgresRAGStore":
      optionalText("connectionString");
      if (get("lexicalMode") !== absent)
        choice("lexicalMode", ["native", "portable"]);
      if (get("indexType") !== absent)
        choice("indexType", ["none", "hnsw", "ivfflat"]);
      limit("dimensions");
      break;
    case "createSQLiteRAGStore":
      optionalText("path");
      limit("dimensions");
      break;
    case "createPubSubReaction":
      object("subscription");
      callback("process");
      callback("onError", true);
      break;
    case "createVulnerabilityIntelligenceWorker":
      text("workerId");
      for (const key of ["history", "leases", "adapters", "stores"])
        object(key);
      for (const key of [
        "healthMaxAgeMs",
        "intervalMs",
        "leaseTtlMs",
        "maxStaleMs",
        "retryDelayMs",
        "tickMs",
      ])
        limit(key);
      limit("retries", 0);
      if (
        call.isArray?.("inventory") &&
        call.callback?.("inventoryProvider") === true
      )
        errors.add("Choose inventory or inventoryProvider");
      break;
  }
  return finish();
}
