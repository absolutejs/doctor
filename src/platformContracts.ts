import type { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceMember,
} from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
export const platformContracts = {
  billing: {
    version: "0.27.0",
    names: ["createPlan", "computeInvoice", "readProviderBalances"],
    inspect: billing,
  },
  blob: {
    version: "0.10.2",
    names: ["validateKey", "collectBody", "parseByteRange"],
    inspect: blob,
  },
  compliance: {
    version: "0.14.0",
    names: [
      "createCompliancePolicy",
      "createMessagingConsentLedger",
      "createMessagingConsentDispatchPolicy",
      "createNotificationPreferences",
    ],
    methods: {
      createMessagingConsentLedger: ["grant", "revoke", "decision", "history"],
      createNotificationPreferences: ["record", "adopt"],
    },
    inspect: compliance,
  },
  consent: {
    version: "0.3.1",
    names: ["createConsentStore", "resolveRegion", "guardConsent"],
    methods: {
      createConsentStore: ["decide", "setRegion", "setGpc", "applyRemote"],
    },
    inspect: consent,
  },
  compute: {
    version: "0.13.1",
    names: ["capacity", "defineTask", "createPool", "processOnly"],
    methods: { createPool: ["run", "stream"] },
    inspect: compute,
  },
};
function check(
  r: Review,
  key: string,
  v: Value,
  predicate: (v: Value) => boolean,
  optional = false,
) {
  if (v === unknown) r.pending.add(key);
  else if (!(optional && v === absent) && !predicate(v))
    r.errors.add("Invalid " + key);
}
const string = (v: Value) => typeof v === "string";
const text = (v: Value) => typeof v === "string" && !!v.trim();
const bool = (v: Value) => typeof v === "boolean";
const integer =
  (min = 0, max = Number.MAX_SAFE_INTEGER) =>
  (v: Value) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const oneOf =
  (...values: string[]) =>
  (v: Value) =>
    typeof v === "string" && values.includes(v);
function field(
  r: Review,
  key: string,
  predicate: (v: Value) => boolean,
  optional = false,
) {
  if (r.structured(key)) r.errors.add("Invalid " + key);
  else check(r, key, r.get(key), predicate, optional);
}
function billing(r: Review, c: ImportedCall) {
  if (!r.object("$self")) return;
  if (c.name === "readProviderBalances") {
    for (const provider of [
      "twilio",
      "apollo",
      "deepgram",
      "elevenlabs",
      "anthropic",
      "openai",
    ]) {
      if (r.get(provider) === absent || !r.object(provider)) continue;
      const keys =
        provider === "twilio"
          ? ["accountSid", "authToken"]
          : [
              ["anthropic", "openai"].includes(provider)
                ? "adminKey"
                : "apiKey",
            ];
      for (const key of keys) field(r, provider + "." + key, string);
    }
    for (const provider of ["brave", "pinecone"]) {
      const v = r.get(provider);
      if (v === absent || v === null || !r.object(provider)) continue;
      field(r, provider + ".capturedAt", text);
      const nullable = (v: Value) => v === null || integer()(v);
      if (provider === "brave") {
        for (const key of ["monthlyLimit", "monthlyRemaining", "resetSeconds"])
          field(r, "brave." + key, nullable);
        const limit = r.get("brave.monthlyLimit"),
          left = r.get("brave.monthlyRemaining");
        if (
          typeof limit === "number" &&
          typeof left === "number" &&
          left > limit
        )
          r.errors.add("Remaining Brave queries exceed the reported quota");
      } else {
        field(r, "pinecone.tokensUsed", integer());
        field(r, "pinecone.monthlyTokenLimit", nullable);
        field(r, "pinecone.monthlyBudgetTokens", nullable, true);
        field(r, "pinecone.exhausted", bool, true);
      }
    }
    return;
  }
  // These checks supplement invoice.ts pricing, period and tier validation.
  const id = (v: Value) =>
    typeof v === "string" &&
    !!v &&
    v === v.trim() &&
    v.length <= 512 &&
    !/[\x00-\x1f]/.test(v) &&
    v.isWellFormed();
  const prefix = c.name === "computeInvoice" ? "plan." : "";
  if (prefix) {
    field(r, "tenant", id);
    if (!r.object("plan")) return;
  }
  field(r, prefix + "name", id);
  const meta = prefix + "metadata";
  if (r.get(meta) !== absent && r.object(meta)) {
    const entries = c.members?.(meta, "registry");
    if (!entries) r.pending.add("metadata");
    for (const entry of entries ?? [])
      check(r, "metadata value", entry.literal("$self"), string);
  }
  const dims = prefix + "pricedDimensions";
  if (!r.object(dims)) return;
  const entries = c.members?.(dims, "registry");
  if (!entries) r.pending.add("dimensions");
  for (const dim of entries ?? []) {
    if (!id(dim.name ?? ""))
      r.errors.add("Invalid billing dimension identifier");
    check(r, "dimension label", dim.literal("label"), id, true);
  }
}
function blob(r: Review, c: ImportedCall) {
  const value = c.argumentLiteral!(0);
  if (c.name === "validateKey") {
    if (value === unknown && !r.structured("$self")) r.pending.add("blob key");
    else if (
      typeof value !== "string" ||
      /[\\\0]/.test(value) ||
      value.split("/").some((s) => !s || s === "." || s === "..")
    )
      r.errors.add(
        "Use a relative blob key without empty, dot, backslash or NUL segments",
      );
    return;
  }
  if (c.name === "collectBody") {
    const options = c.argumentLiteral!(1);
    if (options !== absent && options !== unknown)
      r.errors.add("Use an options object for body limits");
    const max = c.argumentLiteral!(1, "maxBytes");
    check(r, "maxBytes", max, integer(), true);
    if (value === unknown) {
      if (r.structured("$self"))
        r.errors.add("Supply text, a Uint8Array or a readable byte stream");
      else r.pending.add("body size");
    } else if (typeof value !== "string") r.errors.add("Supply text or bytes");
    else if (
      typeof max === "number" &&
      new TextEncoder().encode(value).length > max
    )
      r.errors.add("UTF-8 body exceeds maxBytes");
    return;
  }
  const size = c.argumentLiteral!(1);
  check(r, "blob size", size, integer());
  if (value === unknown && !r.structured("$self")) {
    r.pending.add("range header");
    return;
  }
  if (value === null || value === absent) return;
  if (typeof value !== "string") {
    r.errors.add("Supply a byte range header");
    return;
  }
  const m = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!m || (!m[1] && !m[2]) || (m[1] && m[2] && Number(m[1]) > Number(m[2])))
    r.warnings.add("Blob ignores this range header");
  else if (
    typeof size === "number" &&
    (m[1] ? Number(m[1]) >= size : size === 0 || Number(m[2]) === 0)
  )
    r.warnings.add("Byte range is unsatisfiable for this size");
}
function policy(r: Review, c: ImportedCall) {
  function settings(item: SourceMember, base: boolean) {
    if (!item.object("$self")) {
      if (item.literal("$self") === unknown && !item.items?.("$self"))
        r.pending.add("classification settings");
      else r.errors.add("Supply classification settings");
      return;
    }
    if (base)
      check(
        r,
        "classification ID",
        item.literal("id"),
        (v) => v === item.name && text(v),
      );
    if (!item.globalInfinity?.("retentionMs"))
      check(r, "retentionMs", item.literal("retentionMs"), integer(), !base);
    check(r, "residency", item.literal("residency"), text, true);
    check(r, "erasureExempt", item.literal("erasureExempt"), bool, true);
  }
  if (!r.object("classifications")) return;
  const classes = c.members?.("classifications", "registry");
  if (!classes) r.pending.add("classification registry");
  for (const cls of classes ?? []) settings(cls, true);
  if (r.get("tenantOverrides") === absent || !r.object("tenantOverrides"))
    return;
  const tenants = c.members?.("tenantOverrides", "registry");
  if (!tenants) r.pending.add("tenant overrides");
  for (const tenant of tenants ?? []) {
    if (!tenant.name?.trim()) r.errors.add("Supply a tenant identifier");
    const overrides = tenant.entries?.("$self");
    if (!overrides) {
      if (tenant.literal("$self") !== unknown || tenant.items?.("$self"))
        r.errors.add("Use a tenant override registry");
      else r.pending.add("tenant overrides");
    }
    for (const change of overrides ?? []) {
      if (classes && !classes.some((x) => x.name === change.name))
        r.errors.add("Override only declared classifications");
      settings(change, false);
      const keys = change.entries?.("$self");
      if (!keys) r.pending.add("override fields");
      else if (
        keys.some(
          (x) =>
            !["retentionMs", "residency", "erasureExempt"].includes(x.name!),
        )
      )
        r.errors.add(
          "Only retention, residency and erasure exemption may be overridden",
        );
    }
  }
}
function compliance(r: Review, c: ImportedCall) {
  if (!r.object("$self")) return;
  if (c.name === "createCompliancePolicy") return policy(r, c);
  if (c.name === "createMessagingConsentDispatchPolicy") {
    r.callback("ledger.decision");
    return;
  }
  if (c.name === "createNotificationPreferences") {
    if (!c.method) {
      for (const k of ["store.transaction", "resolve", "verifyEvidence"])
        r.callback(k);
      return;
    }
    const valid = (v: Value) =>
      typeof v === "string" && !!v && v.trim() === v && v.length <= 4096;
    for (const key of ["tenant", "id", "evidence", "channel", "destination"])
      field(r, key, valid);
    field(r, "at", integer(0, Date.now()));
    field(r, "kind", oneOf("grant", "deny", "block", "clear"));
    const kind = r.get("kind"),
      ch = r.get("channel");
    if (kind === "grant" || kind === "deny") {
      field(r, "owner", valid);
      field(r, "purpose", valid);
    }
    if (kind === "clear") field(r, "block", valid);
    if (
      typeof ch === "string" &&
      ["sms", "mms", "rcs"].includes(ch.toLowerCase())
    )
      field(
        r,
        "destination",
        (v) => typeof v === "string" && /^\+[1-9]\d{6,14}$/.test(v),
      );
    if (c.method === "adopt") check(r, "review", c.argumentLiteral!(1), valid);
    return;
  }
  if (!c.method) {
    for (const key of ["append", "latest", "history"])
      r.callback("store." + key);
    r.callback("id", true);
    if (r.get("audit") !== absent) r.callback("audit.append");
    return;
  }
  for (const key of ["recipient", "purpose", "programId"]) field(r, key, text);
  field(r, "tenant", text, true);
  field(r, "transport", oneOf("sms", "mms", "rcs", "whatsapp"));
  if (c.method === "grant" || c.method === "revoke") {
    check(r, "evidence source", c.argumentLiteral!(1, "source"), text);
    check(
      r,
      "evidence timestamp",
      c.argumentLiteral!(1, "at"),
      integer(0, Date.now()),
    );
    check(
      r,
      "idempotency key",
      c.argumentLiteral!(1, "idempotencyKey"),
      text,
      true,
    );
  }
}
const country = (v: Value) =>
  typeof v === "string" && /^[A-Z]{2}$/.test(v) && v !== "XX" && v !== "ZZ";
function region(r: Review, prefix: string) {
  field(r, prefix + "regime", oneOf("opt-in", "opt-out"));
  field(r, prefix + "source", oneOf("country", "timezone", "unknown"));
  const optOut = r.get(prefix + "regime") === "opt-out";
  field(
    r,
    prefix + "country",
    optOut ? country : (v) => v === null || string(v),
  );
  if (optOut && r.get(prefix + "source") === "unknown")
    r.errors.add("Opt-out needs a known region");
}
function consent(r: Review, c: ImportedCall) {
  if (c.method === "setGpc") {
    field(r, "$self", bool);
    return;
  }
  if (!r.object("$self")) return;
  if (c.method === "setRegion") return region(r, "");
  if (c.method === "decide" || c.method === "applyRemote") {
    const remote = c.method === "applyRemote";
    if (remote) {
      field(r, "decidedAt", integer());
      if (
        typeof r.get("decidedAt") === "number" &&
        c.receiverCallback?.("now") === absent &&
        (r.get("decidedAt") as number) > Date.now()
      )
        r.errors.add("Remote consent is dated in the future");
      if (!r.object("choices")) return;
      if (r.get("provenance") !== absent && r.object("provenance")) {
        field(
          r,
          "provenance.source",
          oneOf("accept-all", "reject-all", "custom"),
        );
        field(r, "provenance.gpc", bool);
        if (r.object("provenance.region")) {
          field(r, "provenance.region.country", (v) => v === null || string(v));
          field(
            r,
            "provenance.region.source",
            oneOf("country", "timezone", "unknown"),
          );
          field(r, "provenance.region.regime", oneOf("opt-in", "opt-out"));
        }
      }
    }
    const choices = c.members?.(remote ? "choices" : "$self", "registry");
    const categories = c
      .receiverMembers?.("categories")
      ?.map((item) => item.literal("$self"));
    if (!categories || categories.includes(unknown))
      r.pending.add("configured categories");
    if (!choices) r.pending.add("choices");
    else if (!choices.length) r.errors.add("Supply at least one choice");
    for (const choice of choices ?? []) {
      const v = choice.literal("$self");
      check(r, "consent choice", v, bool);
      if (
        categories &&
        !categories.includes(unknown) &&
        !categories.includes(choice.name!)
      )
        r.errors.add("Choose a configured category");
      if (
        remote &&
        ((v === false && r.get("provenance.source") === "accept-all") ||
          (v === true && r.get("provenance.source") === "reject-all"))
      )
        r.errors.add("Consent choices contradict provenance");
    }
    return;
  }
  if (c.name === "guardConsent") {
    field(r, "category", text);
    for (const k of ["start", "store.getState", "store.subscribe"])
      r.callback(k);
    r.callback("onError", true);
    return;
  }
  function list(key: string, valid: (v: Value) => boolean) {
    const items = c.members?.(key, "list");
    if (!items) {
      if (r.get(key) === unknown && !c.objectLiteral?.(key)) r.pending.add(key);
      else r.errors.add("Supply an array for " + key);
      return;
    }
    const values = items.map((item) => item.literal("$self"));
    for (const value of values) check(r, key, value, valid);
    return values;
  }
  if (c.name === "resolveRegion") {
    if (r.get("rules") !== absent && r.object("rules")) {
      field(r, "rules.fallback", oneOf("opt-in", "opt-out"));
      field(r, "rules.allowTimeZoneOptOut", bool, true);
      list("rules.optOutCountries", country);
    }
    return;
  }
  const valid = (v: Value) =>
    typeof v === "string" &&
    !!v &&
    v.trim() === v &&
    !["constructor", "__proto__", "prototype"].includes(v);
  const keys = list("categories", valid);
  if (keys?.length === 0) r.errors.add("Supply at least one category");
  for (const k of ["categories", "gpcCategories", "optOutCategories"]) {
    if (r.get(k) === absent) continue;
    const values = k === "categories" ? keys : list(k, valid);
    const seen = new Set();
    for (const v of values ?? []) {
      if (v === unknown) continue;
      if (seen.has(v)) r.errors.add("Remove duplicate categories in " + k);
      seen.add(v);
      if (keys && !keys.includes(unknown) && !keys.includes(v))
        r.errors.add("Use configured categories in " + k);
    }
  }
  field(r, "gpc", bool, true);
  field(r, "storageKey", text, true);
  for (const key of ["now", "migrate"]) r.callback(key, true);
  if (r.object("region")) region(r, "region.");
}
function compute(r: Review, c: ImportedCall) {
  const max = 2147483647;
  if (c.name === "defineTask" || c.name === "processOnly") {
    const task = c.name === "defineTask";
    if (task)
      field(r, "$self", (v) => typeof v === "string" && v.startsWith("file:"));
    const fn = c.argumentCallback!(task ? 1 : 0);
    if (fn === unknown) r.pending.add("task handler");
    else if (fn !== true) r.errors.add("Supply a task function");
    return;
  }
  if (c.method) {
    if (c.argumentLiteral!(0) !== unknown)
      r.errors.add("Supply a defined task");
    if (c.method === "stream" && c.argumentLiteral!(1) !== unknown)
      r.errors.add("Supply a readable byte stream");
    const arg = (key: string) => c.argumentLiteral!(2, key);
    const isolation = c.receiverLiteral!("isolation"),
      ceiling = c.receiverLiteral!("binaryMiB");
    const budget = arg("binaryMiB"),
      stream = c.method === "stream";
    check(r, "timeoutMs", arg("timeoutMs"), integer(1, max), true);
    check(r, "binaryMiB", budget, integer(1, 64), true);
    if (stream || (budget !== absent && budget !== unknown)) {
      if (isolation === unknown) r.pending.add("pool isolation");
      else if (isolation !== "process")
        r.errors.add("Binary transport requires process isolation");
      if (ceiling === unknown) r.pending.add("pool binary ceiling");
      else if (
        typeof ceiling === "number" &&
        typeof budget === "number" &&
        budget > ceiling
      )
        r.errors.add("Binary request exceeds pool ceiling");
    }
    if (stream) {
      const size =
        budget === absent ? (ceiling === absent ? 1 : ceiling) : budget;
      check(
        r,
        "chunkBytes",
        arg("chunkBytes"),
        integer(1, (typeof size === "number" ? size : 64) * 1048576),
        true,
      );
    } else {
      const transfer = c.argumentMembers?.(2, "transfer", "list");
      if (transfer?.length && isolation === "process")
        r.errors.add("Process pools cannot transfer buffers");
      if (transfer?.length && isolation === unknown)
        r.pending.add("pool isolation");
      if (arg("transfer") !== absent && arg("transfer") !== unknown)
        r.errors.add("Use a transfer list");
      if (!transfer && arg("transfer") === unknown)
        r.pending.add("transfer list");
    }
    return;
  }
  if (c.name === "createPool" && r.get("$self") === absent) return;
  if (!r.object("$self")) return;
  for (const key of [
    "processes",
    "maxWorkers",
    "workerMiB",
    "memoryMiB",
    "reserveMiB",
  ])
    field(r, key, integer(key === "reserveMiB" ? 0 : 1, max), true);
  if (c.name === "capacity") return;
  field(r, "isolation", oneOf("thread", "process"), true);
  for (const key of ["sanitizeErrors", "sharedMemory", "metrics"])
    field(r, key, bool, true);
  r.callback("onTiming", true);
  for (const key of ["maxPending", "idleMs", "timeoutMs", "bufferedMiB"])
    field(r, key, integer(key === "maxPending" ? 0 : 1, max), true);
  field(
    r,
    "reserveForeground",
    (v) => v === "auto" || integer(0, max)(v),
    true,
  );
  field(r, "maxReplyBytes", integer(1, 64 * 1048576), true);
  field(r, "binaryMiB", integer(1, 64), true);
  const limits = r.get("processLimits");
  if (limits !== absent && r.object("processLimits")) {
    field(
      r,
      "processLimits.parent",
      (v) => typeof v === "string" && v.startsWith("/"),
    );
    const controls = ["cpuPercent", "memoryMiB", "maxTasks"];
    for (const key of controls)
      field(r, "processLimits." + key, integer(1, max), true);
    if (controls.every((key) => r.get("processLimits." + key) === absent))
      r.errors.add("Specify at least one process limit");
    const entries = c.members?.("processLimits", "registry");
    if (
      entries?.some((x) => x.name !== "parent" && !controls.includes(x.name!))
    )
      r.errors.add("Unknown process limit");
  }
  const isolation = r.get("isolation");
  if (
    isolation !== unknown &&
    isolation !== "process" &&
    (r.get("sharedMemory") === true ||
      c.objectLiteral?.("processLimits") ||
      ["binaryMiB", "bufferedMiB"].some((k) => typeof r.get(k) === "number"))
  )
    r.errors.add(
      "Use process isolation for binary transport, shared memory or process limits",
    );
}
