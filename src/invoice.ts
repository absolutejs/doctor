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
  const modern = !lt(version, "0.25.0");
  function choice(v: Value, allowed: string[], key: string) {
    if (v === unknown) pending.add(key);
    else if (typeof v !== "string" || !allowed.includes(v))
      errors.add("Invalid " + key);
  }
  function route(read: (k: string) => Value) {
    choice(
      read("mode"),
      ["review", "durable-idempotency"],
      "delivery guarantee",
    );
    choice(read("kind"), ["collect", "report"], "destination kind");
    for (const key of ["id", "account"]) {
      const v = read(key);
      if (v === unknown) pending.add("destination " + key);
      else if (typeof v !== "string" || !v.trim() || v !== v.trim())
        errors.add("Invalid destination " + key);
    }
  }
  function digits(v: Value) {
    const n = numeric(v, "currency precision", true);
    if (n !== undefined && n > 9) errors.add("Unsupported currency precision");
  }
  if (api === "createHttpsInvoiceDestination") {
    if (!modern) errors.add("Require Billing 0.25 for invoice delivery");
    route(get);
    callback("token");
    const endpoint = get("endpoint");
    if (endpoint === unknown) pending.add("endpoint");
    else if (typeof endpoint !== "string" || !URL.canParse(endpoint))
      errors.add("Supply an HTTPS endpoint");
    else {
      const url = new URL(endpoint);
      if (
        endpoint.trim() !== endpoint ||
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        endpoint.includes("?") ||
        endpoint.includes("#")
      )
        errors.add(
          "Use a fixed HTTPS endpoint on port 443 without embedded credentials, query or fragment",
        );
    }
    if (get("kind") === "collect" && object("minorDigits")) {
      const entries = call.members?.("minorDigits", "registry");
      if (!entries) pending.add("currency precision");
      else if (!entries.length) errors.add("Supply supported currencies");
      else
        for (const entry of entries) {
          if (!/^[a-z]{3}$/.test(entry.name ?? ""))
            errors.add("Use lowercase currency codes");
          digits(entry.literal("$self"));
        }
    }
    return finish();
  }
  if (
    call.method &&
    call.name === "createInvoiceLedger" &&
    !["finalize", "reconcile"].includes(call.method)
  ) {
    if (!modern) errors.add("Require Billing 0.25 for invoice delivery");
    text("tenant");
    switch (call.method) {
      case "deliveryWork": {
        choice(get("task"), ["send", "review", "settlement"], "delivery task");
        const limit = get("limit");
        if (
          limit !== absent &&
          (numeric(limit, "batch limit", true, true) ?? 1) > 200
        )
          errors.add("Batch limit exceeds 200");
        break;
      }
      case "authorizeCollection":
        text("approvalId");
        break;
      case "invoiceDeliveries":
        text("invoiceId");
        break;
      case "backfillReport":
        for (const k of ["invoiceId", "destination", "actor", "reason"])
          text(k);
        break;
      case "reviewDelivery": {
        for (const k of ["key", "token", "actor", "reason"]) text(k);
        choice(get("decision"), ["confirm", "replay"], "review decision");
        if (get("decision") === "replay") {
          const proof = get("confirmedNoEffect");
          if (proof === unknown) pending.add("no effect confirmation");
          else if (proof !== true)
            errors.add("Confirm no external effect before replay");
        }
        break;
      }
      default:
        text("key");
    }
    return finish();
  }
  if (api === "createInvoiceLedger") {
    if (get("delivery") !== absent) {
      if (!modern && call.objectLiteral?.("delivery"))
        errors.add("Upgrade to Billing 0.25 before enabling delivery");
      if (object("delivery")) {
        const timeout = get("delivery.timeoutMs");
        if (
          timeout !== absent &&
          (numeric(timeout, "delivery timeout", true, true) ?? 1) > 300000
        )
          errors.add("Delivery timeout exceeds five minutes");
        const targets = call.members?.("delivery.destinations", "list");
        let approval = false;
        const ids = new Set<string>();
        if (!targets) {
          if (get("delivery.destinations") === unknown)
            pending.add("destinations");
          else errors.add("Supply invoice destinations");
        } else if (!targets.length) errors.add("Supply invoice destinations");
        else
          for (const d of targets) {
            const factory = (key: string) =>
              d.factoryArgument?.(
                "@absolutejs/billing/invoices",
                "createHttpsInvoiceDestination",
                0,
                key,
              );
            const kind = factory("kind") ?? d.literal("kind"),
              id = factory("id") ?? d.literal("id");
            if (typeof id === "string") {
              if (ids.has(id)) errors.add("Duplicate destination");
              ids.add(id);
            }
            if (kind === "collect") approval = true;
            if (factory("kind") !== undefined) continue;
            if (!d.object("$self")) {
              if (d.literal("$self") === unknown) pending.add("destination");
              else errors.add("Invalid destination");
              continue;
            }
            route(d.literal);
            const binding = d.literal("binding");
            if (binding === unknown) pending.add("receiver identity");
            else if (typeof binding !== "string" || !binding.trim())
              errors.add("Supply a fixed receiver identity");
            for (const key of ["submit", "lookup"]) {
              const fn = d.callback(key);
              if (fn === unknown) pending.add(key);
              else if (fn !== true) errors.add("Supply a callable " + key);
            }
            if (kind === "collect") {
              if (d.literal("minorDigits") !== unknown)
                errors.add("Supply currency precision");
              else {
                const entries = d.entries?.("minorDigits");
                if (!entries) pending.add("currency precision");
                else if (!entries.length)
                  errors.add("Supply supported currencies");
                else
                  for (const entry of entries) {
                    if (!/^[a-z]{3}$/.test(entry.name ?? ""))
                      errors.add("Use lowercase currency codes");
                    digits(entry.literal("$self"));
                  }
              }
            }
          }
        callback("delivery.approval", !approval);
      }
    }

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
