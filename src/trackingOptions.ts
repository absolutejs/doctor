import type { Input } from "./packageChecks.js";
import { absent, unknown } from "./source.js";

export function insights({ api, methods, get, prod, call, warnings }: Input) {
  if (api === "createInsights") methods("db", "select", "insert");
  if (api === "createBrowserTracker") {
    if (get("storage") !== absent && get("storage") !== null)
      methods("storage", "getItem", "removeItem", "setItem");
    if (prod && call.returnLiteral?.("enabled") === true)
      warnings.add("Check tracking consent before queueing and sending events");
  }
  if (api === "createInsightsHealthChecks" && get("insights") !== absent)
    methods("insights", "lastActivityAt");
}
export function performance({
  api,
  get,
  endpoint,
  optionalText,
  object,
  call,
  errors,
  pending,
  secondary,
}: Input) {
  if (api === "startPerformanceRollup") {
    secondary("intervalMs", 1);
    secondary("warmupMs", 0);
    if (
      call.argumentLiteral?.(1) !== absent &&
      call.argumentLiteral?.(1) !== unknown
    )
      errors.add("Supply rollup options as an object");
    pending.add("rollup database");
    const tasks = call.argumentMembers?.(1, "alsoRun", "list");
    const supplied = call.argumentLiteral?.(1, "alsoRun");
    if (!tasks && supplied !== absent) {
      if (supplied === unknown) pending.add("rollup callbacks");
      else errors.add("Pass a list of rollup callbacks");
    }
    for (const task of tasks ?? []) {
      const cb = task.callback("$self");
      if (cb === unknown) pending.add("rollup callback");
      else if (cb !== true) errors.add("Use functions in alsoRun");
    }
  } else if (api === "startResourceTiming") {
    endpoint("endpoint", true);
    optionalText("release");
    optionalText("environment");
    const paths = call.stringList?.("ignorePaths");
    if (paths === false)
      errors.add("Supply a list of path strings for ignorePaths");
    if (paths === unknown) pending.add("ignorePaths");
  } else if (get("shape") !== absent && object("shape")) {
    optionalText("shape.placeholder");
    if (get("shape.idPatterns") !== absent) {
      if (
        call.isArray?.("shape.idPatterns") ||
        get("shape.idPatterns") === unknown
      )
        pending.add("route ID regular expressions");
      else
        errors.add("Use an array of regular expressions for shape.idPatterns");
    }
  }
}
export function productAnalytics({
  call,
  api,
  endpoint,
  get,
  prod,
  warnings,
  errors,
  pending,
}: Input) {
  if (api === "defineTrackingCatalog") {
    const defs = call.members?.("$self", "list");
    if (!defs) {
      if (get("$self") === unknown && !call.objectLiteral?.("$self"))
        pending.add("catalog definitions");
      else errors.add("Provide an array of tracking definitions");
      return;
    }
    const seen = new Set<string>();
    for (const item of defs) {
      const event = item.literal("event"),
        version = item.literal("version");
      for (const field of [
        "event",
        "version",
        "owner",
        "label",
        "meaning",
        "retentionDays",
        "source",
        "consent",
      ]) {
        const v = item.literal(field);
        if (v === unknown) pending.add(field);
        else if (field === "version" || field === "retentionDays") {
          if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1)
            errors.add("Choose a positive integer for " + field);
        } else if (field === "consent") {
          if (typeof v !== "boolean")
            errors.add("Declare whether the event requires consent");
        } else if (
          typeof v !== "string" ||
          !v.trim() ||
          (field === "event" && !/^[a-z][a-z0-9.-]{0,63}$/.test(v)) ||
          (field === "source" && !["browser", "server"].includes(v))
        )
          errors.add("Supply a valid tracking " + field);
      }
      if (typeof event === "string" && typeof version === "number") {
        const key = event + ":" + version;
        if (seen.has(key)) errors.add("Use unique event and version pairs");
        seen.add(key);
      }
      const fields = item.entries?.("fields");
      if (!fields) {
        if (item.literal("fields") === unknown) pending.add("event fields");
        else errors.add("Define a fields object for each event");
      }
      for (const field of fields ?? []) {
        if (!field.name || !/^[a-zA-Z][a-zA-Z0-9]{0,63}$/.test(field.name))
          errors.add("Use alphanumeric field names beginning with a letter");
        const kind = field.literal("kind"),
          min = field.literal("minimum"),
          max = field.literal("maximum");
        if (kind === unknown) pending.add("field kind");
        else if (
          typeof kind !== "string" ||
          !["number", "string", "boolean"].includes(kind)
        )
          errors.add("Choose number, string or boolean for each field kind");
        for (const v of [min, max]) {
          if (v === unknown) pending.add("field bounds");
          else if (
            v !== absent &&
            (typeof v !== "number" || !Number.isFinite(v))
          )
            errors.add("Use finite field bounds");
        }
        if (typeof min === "number" && typeof max === "number" && min > max)
          errors.add("Set minimum no higher than maximum");
      }
    }
    return;
  }
  if (api === "createProductAnalyticsHealthChecks") {
    if (get("lastReceivedAt") === absent && get("signals") === absent)
      warnings.add(
        "Supply lastReceivedAt or signals to enable a tracking check",
      );
    if (get("$self") === absent)
      errors.add("Supply product analytics health options");
    return;
  }
  endpoint("endpoint", true);
  const id = get("identity");
  if (prod && typeof id === "string" && id.includes("@"))
    warnings.add(
      "Use an opaque account key instead of an email for session storage",
    );
  if (api === "startWorkflowTracking" && get("endpoint") === unknown)
    pending.add("workflow destination");
}
