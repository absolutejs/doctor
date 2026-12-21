import { absent, unknown, type ImportedCall } from "./source.js";
export const metering = "@absolutejs/metering";
type Value = ReturnType<ImportedCall["literal"]>;
export function inspectMetering(
  call: ImportedCall,
  current: boolean,
  errors: string[],
  warnings: string[],
  pending: Set<string>,
) {
  const get = call.literal;
  if (!current) {
    warnings.push(
      "Migrate to Metering 0.10 for durable usage and exact cursor acknowledgements",
    );
    return;
  }
  if (call.name === "createDurableSink") {
    errors.push("Replace createDurableSink with ledger destinations");
    return;
  }
  if (
    call.name === "createSqliteMeterLedger" ||
    call.name === "createPostgresMeterLedger"
  ) {
    const sqlite = call.name === "createSqliteMeterLedger";
    if (call.argumentLiteral?.(0) !== unknown)
      errors.push(
        sqlite
          ? "Supply a dedicated SQLite database"
          : "Supply a transaction runner",
      );
    else
      pending.add(
        sqlite
          ? "SQLite file persistence"
          : "PostgreSQL transaction isolation and schema",
      );
    return;
  }
  if (call.invalidOptions) errors.push("Supply an options object");
  function text(k: string, v: Value = get(k)) {
    if (v === unknown) pending.add(k);
    else if (
      typeof v !== "string" ||
      !v.trim() ||
      v !== v.trim() ||
      v.includes("\0") ||
      v.length > 512
    )
      errors.push("Invalid " + k);
    else return v;
  }
  function limit(k: string, max = 2147483647, fallback?: number) {
    const v = get(k);
    if (v === absent) return fallback;
    if (v === unknown) pending.add(k);
    else if (
      typeof v !== "number" ||
      !Number.isSafeInteger(v) ||
      v <= 0 ||
      v > max
    )
      errors.push("Invalid " + k);
    else return v;
  }
  function instance(
    k: string,
    from: string,
    names: string[],
    methods: string[],
  ) {
    const factory = call.factory(k);
    if (
      typeof factory !== "symbol" &&
      factory.from === from &&
      names.includes(factory.name)
    )
      return;
    if (call.objectLiteral?.(k)) {
      for (const method of methods) {
        const c = call.callback?.(k + "." + method);
        if (c === unknown) pending.add(k);
        else if (c !== true) errors.push("Supply " + k + "." + method);
      }
    } else if (get(k) === unknown && !call.isArray?.(k)) pending.add(k);
    else errors.push("Supply " + k);
  }
  if (call.name === "workloadMeterElysia") {
    instance(
      "reporter",
      metering + "/reporter",
      ["createWorkloadMeterReporter"],
      ["record"],
    );
    return;
  }
  instance(
    "ledger",
    metering,
    ["createSqliteMeterLedger", "createPostgresMeterLedger"],
    ["transaction"],
  );
  if (call.name === "createWorkloadMeterReporter") {
    text("tenant");
    text("sourceId");
    const token = get("token");
    if (token === unknown) pending.add("token");
    else if (
      typeof token !== "string" ||
      !token.trim() ||
      token !== token.trim() ||
      /[\r\n]/.test(token)
    )
      errors.push("Supply a collector token");
    const endpoint = text("endpoint");
    if (endpoint)
      try {
        const u = new URL(endpoint);
        if (
          u.username ||
          u.password ||
          u.hash ||
          u.search ||
          !(
            u.protocol === "https:" ||
            (u.protocol === "http:" &&
              ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
          )
        )
          errors.push(
            "Require HTTPS or loopback without embedded credentials, query or fragment",
          );
      } catch {
        errors.push("Invalid collector URL");
      }
    const mode = get("durableIdempotency");
    if (mode === unknown) pending.add("collector idempotency");
    else if (mode !== true)
      errors.push("Require durable collector idempotency");
    const batch = limit("batchSize", 10000, 100),
      max = limit("maxPending", Number.MAX_SAFE_INTEGER, 1000);
    if (batch && max && batch > max)
      errors.push("Batch exceeds backlog capacity");
    limit("timeoutMs");
    limit("flushIntervalMs");
    return;
  }
  for (const key of ["sinks", "snapshot", "restore"]) {
    if (get(key) === absent) continue;
    if (
      get(key) === unknown &&
      !call.objectLiteral?.(key) &&
      !call.isArray?.(key)
    )
      pending.add("legacy settings");
    else errors.push("Migrate legacy " + key);
  }
  limit("deliveryTimeoutMs", 1073741823);
  const destinations = call.members?.("destinations", "list");
  if (!destinations) {
    const v = get("destinations");
    if (v === unknown) pending.add("destinations");
    else if (v !== absent) errors.push("Supply a destinations array");
  } else {
    const ids = new Set<string>();
    for (const d of destinations) {
      const id = text("destination ID", d.literal("id"));
      if (id && ids.has(id)) errors.push("Duplicate destination ID");
      if (id) ids.add(id);
      const mode = d.literal("mode");
      if (mode === unknown) pending.add("destination mode");
      else if (mode !== "review" && mode !== "durable-idempotency")
        errors.push("Choose an explicit delivery guarantee");
      const send = d.callback("send");
      if (send === unknown) pending.add("send");
      else if (send !== true) errors.push("Supply a destination send function");
    }
  }
  function registry(key: string) {
    const entries = call.members?.(key, "registry");
    if (!entries && get(key) !== absent) {
      if (get(key) === unknown && !call.isArray?.(key)) pending.add(key);
      else errors.push("Invalid " + key);
    }
    return entries;
  }
  for (const group of registry("rollingBudgets") ?? []) {
    const entries = group.items?.("$self");
    if (!entries) {
      if (group.literal("$self") === unknown && !group.object("$self"))
        pending.add("rolling rules");
      else errors.push("Supply a rolling rule list");
      continue;
    }
    const seen = new Set<string>();
    for (const rule of entries) {
      const dimension = rule.literal("dimension"),
        window = rule.literal("windowMs"),
        limit = rule.literal("limit");
      if (dimension === unknown) pending.add("rolling dimension");
      else if (
        typeof dimension !== "string" ||
        ![
          "requests",
          "errors",
          "cpuMs",
          "bytesEgress",
          "aiRequests",
          "aiInputTokens",
          "aiOutputTokens",
          "aiCostMicros",
        ].includes(dimension)
      )
        errors.push("Invalid rolling dimension");
      if (window === unknown) pending.add("rolling window");
      else if (
        typeof window !== "number" ||
        window <= 0 ||
        !Number.isSafeInteger(window)
      )
        errors.push("Invalid rolling window");
      if (limit === unknown) pending.add("rolling limit");
      else if (
        typeof limit !== "number" ||
        !(limit > 0 && limit <= Number.MAX_SAFE_INTEGER)
      )
        errors.push("Invalid rolling limit");
      if (typeof dimension === "string" && typeof window === "number") {
        const id = dimension + ":" + window;
        if (seen.has(id)) errors.push("Duplicate rolling budget");
        seen.add(id);
      }
    }
  }
  const budgets = registry("budgets");
  for (const b of budgets ?? [])
    for (const key of [
      "requests",
      "errors",
      "cpuMs",
      "processCpuMs",
      "aiRequests",
      "aiInputTokens",
      "aiOutputTokens",
      "aiCostMicros",
      "bytesEgress",
      "hibernationGbSeconds",
    ]) {
      const v = b.literal(key);
      if (v === unknown) pending.add("budget");
      else if (
        v !== absent &&
        (typeof v !== "number" ||
          v < 0 ||
          !Number.isFinite(v) ||
          v > Number.MAX_SAFE_INTEGER)
      )
        errors.push("Invalid budget limit");
    }
}
