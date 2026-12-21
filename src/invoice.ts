import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { lt, valid } from "semver";
type Value = ReturnType<ImportedCall["literal"]>;
export function inspectInvoice(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  const {
    get,
    errors,
    warnings,
    pending,
    finish,
    text,
    callback,
    object,
    api,
  } = factoryReview(call, loc, pkg, production, "payments");
  if (!version || !valid(version) || lt(version, "0.24.0")) {
    warnings.add(
      "Upgrade Billing to 0.24 for complete usage and durable invoice checks",
    );
    return finish();
  }
  if (call.invalidOptions) errors.add("Supply invoice options");
  function numeric(v: Value, kind: string, integer = false, positive = false) {
    if (v === unknown) {
      pending.add(kind);
      return;
    }
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < 0 ||
      v > Number.MAX_SAFE_INTEGER ||
      (integer && !Number.isSafeInteger(v)) ||
      (positive && v === 0)
    )
      errors.add("Invalid " + kind);
    else return v;
  }
  function validCurrency(v: Value) {
    if (v === unknown) pending.add("currency");
    else if (typeof v !== "string" || !/^[a-z]{3}$/i.test(v))
      errors.add("Invalid currency");
    else return v.toLowerCase();
  }
  if (api === "createInvoiceLedger") {
    for (const [key, method] of [
      ["ledger", "transaction"],
      ["meter", "reconcile"],
    ] as const) {
      const f = call.factory(key);
      if (
        typeof f !== "symbol" &&
        f.from === "@absolutejs/metering" &&
        (key === "ledger"
          ? ["createSqliteMeterLedger", "createPostgresMeterLedger"].includes(
              f.name,
            )
          : f.name === "createMeter")
      )
        continue;
      if (object(key)) callback(key + "." + method);
    }
    callback("roster");
    for (const key of ["verifySupplement", "resolvePrice", "clock"])
      callback(key, true);
    return finish();
  }
  if (api !== "createPlan") {
    text("tenant");
    const start = numeric(get("period.start"), "period start", true),
      end = numeric(get("period.end"), "period end", true);
    if (start !== undefined && end !== undefined && start >= end)
      errors.add("Period must be nonempty");
    if (api === "createInvoiceLedger.finalize") text("revision");
    if (call.method) return finish();
  }
  const preview = api === "computeInvoice",
    prefix = preview ? "plan." : "";
  const usage = preview ? call.members?.("usage", "registry") : undefined;
  if (preview) {
    if (!usage) {
      if (object("usage")) pending.add("usage");
    } else for (const u of usage) numeric(u.literal("$self"), "usage quantity");
  }
  const asserted =
    preview && get("currency") !== absent
      ? validCurrency(get("currency"))
      : undefined;
  if (preview && !object("plan")) return finish();
  text(prefix + "name");
  const c = get(prefix + "currency");
  const expected = c === absent ? "usd" : validCurrency(c);
  if (asserted && expected && asserted !== expected)
    errors.add("Currency mismatch");
  for (const key of [
    "basePriceMicros",
    "minimumChargeMicros",
    "denomination",
  ]) {
    const v = get(prefix + key);
    if (v === absent) continue;
    const n = numeric(v, key, true);
    if (key === "denomination" && n !== undefined && !/^10*$/.test(String(n)))
      errors.add("Require a power of ten denomination");
  }
  const rounding = get(prefix + "rounding");
  if (rounding === unknown) pending.add("rounding");
  else if (
    rounding !== absent &&
    rounding !== "truncate" &&
    rounding !== "round-half-up"
  )
    errors.add("Invalid rounding");
  const k = prefix + "pricedDimensions";
  const dimensions = call.members?.(k, "registry");
  if (!dimensions) {
    if (object(k)) pending.add("dimensions");
    return finish();
  }
  for (const dim of dimensions) {
    if (
      !dim.name?.trim() ||
      [
        "__proto__",
        "constructor",
        "prototype",
        "base",
        "minimum-charge-adjustment",
      ].includes(dim.name)
    )
      errors.add("Invalid dimension name");
    if (usage && !usage.some((u) => u.name === dim.name))
      errors.add(
        "Missing priced quantity. Supply explicit zero for inactive usage",
      );
    if (!dim.object("$self")) {
      if (dim.literal("$self") === unknown) pending.add("dimension");
      else errors.add("Invalid dimension");
      continue;
    }
    const read = dim.literal,
      unit = read("unit"),
      free = read("freeTier"),
      rate = read("perUnitMicros"),
      fn = dim.callback("price"),
      tiers = dim.items?.("tiers");
    if (unit !== absent) numeric(unit, "unit", false, true);
    if (free !== absent) numeric(free, "allowance");
    if (rate !== absent) numeric(rate, "unit price");
    if (fn === unknown) pending.add("custom price");
    else if (
      fn === false ||
      (fn === true && typeof unit === "number" && unit !== 1)
    )
      errors.add("Invalid custom price");
    if (!tiers && read("tiers") === unknown) pending.add("tiers");
    else if (!tiers && read("tiers") !== absent) errors.add("Invalid tiers");
    const choices = [rate, fn, read("tiers")].filter((v) => v !== absent);
    if (
      !choices.length ||
      (choices.length > 1 &&
        choices.filter((v) => v !== unknown).length + Number(!!tiers) > 1)
    )
      errors.add("Choose one pricing strategy");
    if (tiers) {
      if (!tiers.length) errors.add("Empty price tiers");
      let previous = 0;
      for (const [i, tier] of tiers.entries()) {
        numeric(tier.literal("perUnitMicros"), "tier rate");
        if (tier.globalInfinity?.("upTo")) {
          if (i !== tiers.length - 1)
            errors.add("Only the last band can be unbounded");
          continue;
        }
        const bound = numeric(tier.literal("upTo"), "tier bound", false, true);
        if (bound !== undefined) {
          if (bound <= previous || i === tiers.length - 1)
            errors.add("Require increasing tiers ending at Infinity");
          previous = bound;
        }
      }
    }
  }
  return finish();
}
