import { absent, unknown, type ImportedCall } from "./source.js";
export const runtime = "@absolutejs/runtime",
  router = "@absolutejs/router";
type Value = ReturnType<ImportedCall["literal"]>;
export function inspectCapacity(
  call: ImportedCall,
  production: boolean,
  current: boolean,
  errors: string[],
  warnings: string[],
  pending: Set<string>,
) {
  const get = call.literal;
  const supervisor = call.from === runtime;
  if (!current) {
    warnings.push(
      supervisor
        ? "Upgrade Runtime to 0.9 for journaled admission and supervised recovery"
        : "Upgrade Router to 0.12 for atomic admission and bounded tenant state",
    );
    return;
  }
  const value = (
    key: string,
    v: Value,
    min = 1,
    max = 2147483647,
    integer = true,
  ) => {
    if (v === unknown) {
      pending.add(key);
      return;
    }
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < min ||
      v > max ||
      (integer && !Number.isSafeInteger(v))
    )
      errors.push("Invalid " + key);
    else return v;
  };
  const limit = (key: string, min = 1, max = 2147483647) => {
    const v = get(key);
    if (v !== absent) return value(key, v, min, max);
  };
  const text = (key: string, v: Value) => {
    if (v === unknown) pending.add(key);
    else if (typeof v !== "string" || !v.trim())
      errors.push("Supply a nonblank " + key);
    else return v;
  };
  const callback = (key: string, required = true) => {
    const v = call.callback?.(key);
    if (v === unknown) pending.add(key);
    else if (v === false || (required && v !== true))
      errors.push("Supply a callable " + key);
  };
  function object(
    key: string,
    methods: string[],
    from: string,
    factories: string[],
  ) {
    if (call.objectLiteral?.(key)) {
      for (const m of methods) callback(key + "." + m);
      return;
    }
    const factory = call.factory(key);
    if (
      typeof factory !== "symbol" &&
      factory.from === from &&
      factories.includes(factory.name)
    )
      return;
    if (get(key) !== unknown || call.isArray?.(key))
      errors.push("Supply " + key);
    else pending.add(key);
  }
  if (call.name === "createMemoryRuntimeJournal") {
    if (production)
      warnings.push(
        "An in-memory journal loses intents on restart. Configure durable storage",
      );
    return;
  }
  if (call.name === "createSqliteRuntimeJournal") {
    if (call.argumentLiteral?.(0) !== unknown)
      errors.push("Supply a SQLite connection");
    else pending.add("SQLite persistence and autocommit");
    text("journal scope", call.argumentLiteral!(1));
    return;
  }
  if (call.invalidOptions) errors.push("Supply an options object");
  if (call.name === "execCheckpointDriver") {
    callback("supervise");
    text("imageDir", get("imageDir"));
    for (const key of ["restoreCommand", "checkpointCommand"]) {
      const parts = call.members?.(key, "list");
      if (parts?.length)
        for (const item of parts)
          text("command argument", item.literal("$self"));
      else if (parts || get(key) !== unknown)
        errors.push("Supply a nonempty " + key);
      else pending.add(key);
    }
    return;
  }
  if (supervisor) {
    object("journal", ["list", "reserve", "finish", "review"], runtime, [
      "createSqliteRuntimeJournal",
      "createMemoryRuntimeJournal",
    ]);
    const kind = get("source.kind");
    if (kind === unknown) pending.add("source");
    else if (kind !== "directory") errors.push("Use a directory source");
    text("source root", get("source.root"));
    for (const key of [
      "maxConcurrent",
      "sweepIntervalMs",
      "backoff.maxFailures",
    ])
      limit(key);
    for (const key of ["idleAfterMs", "observeIntervalMs"]) limit(key, 0);
    const base =
      limit("backoff.baseMs", 0) ??
      (get("backoff.baseMs") === absent ? 1000 : undefined);
    const max =
      limit("backoff.maxMs") ??
      (get("backoff.maxMs") === absent ? 60000 : undefined);
    if (max !== undefined && base !== undefined && base > max)
      errors.push("Keep baseMs within maxMs");
    for (const key of [
      "approveEviction",
      "spawn",
      "readiness",
      "shouldIdleKill",
    ])
      callback(key, false);
    if (get("checkpoint") !== absent) {
      object(
        "checkpoint.driver",
        ["checkpoint", "restore", "drop", "has"],
        runtime,
        ["execCheckpointDriver"],
      );
      limit("checkpoint.restoreTimeoutMs");
    }
    return;
  }
  if (call.name === "createBunGateway") {
    object("router", ["admit"], router, ["createRouter"]);
    callback("resolve");
    for (const k of [
      "upstreamHeadersTimeoutMs",
      "upstreamOpenTimeoutMs",
      "upstreamLiveness.connectTimeoutMs",
    ])
      limit(k);
    if (get("upstreamLiveness") !== absent)
      value("liveness interval", get("upstreamLiveness.afterMs"));
    if (get("retry") !== false)
      limit("retry.attempts", 0, Number.MAX_SAFE_INTEGER);
    return;
  }
  limit("maxTenants", 1, Number.MAX_SAFE_INTEGER);
  if (call.callback?.("perTenantConnectionCap") !== true)
    limit("perTenantConnectionCap", 0, Number.MAX_SAFE_INTEGER);
  const balance = get("balance");
  if (balance === unknown) pending.add("balance");
  else if (
    balance !== absent &&
    !["sticky", "round-robin", "least-connections"].includes(String(balance))
  )
    errors.push("Invalid balance strategy");
  const shards = call.members?.("shards", "list");
  if (!shards) {
    if (get("shards") !== unknown || call.objectLiteral?.("shards"))
      errors.push("Supply a shard list");
    else pending.add("shards");
  } else {
    const seen = new Set<string>();
    for (const shard of shards) {
      const id = text("shard id", shard.literal("id"));
      text("shard URL", shard.literal("url"));
      if (id && seen.has(id)) errors.push("Use distinct shard IDs");
      if (id) seen.add(id);
      if (shard.literal("weight") !== absent)
        value(
          "weight",
          shard.literal("weight"),
          Number.MIN_VALUE,
          Infinity,
          false,
        );
    }
  }
  function bucket(tokens: Value, refill: Value) {
    value("tokens", tokens, 0, Number.MAX_SAFE_INTEGER);
    value("refillPerSecond", refill, 0, Infinity, false);
  }
  if (get("perTenantRateLimit") !== absent)
    bucket(
      get("perTenantRateLimit.tokens"),
      get("perTenantRateLimit.refillPerSecond"),
    );
  if (get("perRouteRateLimits") !== absent) {
    const rates = call.members?.("perRouteRateLimits", "registry");
    if (!rates) pending.add("route limits");
    else
      for (const rate of rates)
        bucket(rate.literal("tokens"), rate.literal("refillPerSecond"));
  }
}
