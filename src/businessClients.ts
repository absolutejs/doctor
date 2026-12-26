import type { Input } from "./packageChecks.js";
import { absent, unknown } from "./source.js";

export function hcss({ get, errors }: Input) {
  for (const key of ["clientId", "clientSecret"]) {
    const v = get(key);
    if (typeof v === "string" && v.length > 4096)
      errors.add("Limit " + key + " to 4096 characters");
  }
}
export function jobSources({ range, get, api, errors, pending }: Input) {
  if (api !== "createJobSource") {
    const region = get("region"),
      board = get("board");
    if (typeof board === "string" && !/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(board))
      errors.add("Use the job board identifier without a URL");
    if (region === unknown) pending.add("region");
    else if (region !== absent && region !== "global" && region !== "eu")
      errors.add("Choose global or eu for the board region");
    else if (
      region === "eu" &&
      get("provider") !== unknown &&
      get("provider") !== "lever"
    )
      errors.add("Use the EU region only for Lever boards");
    return;
  }
  range("maxPages", 100);
  range("maxJobs", 10000);
  range("maxResponseBytes", 33554432);
  range("timeoutMs", 120000);
}
function calendarDay(r: Input, key: string) {
  const v = r.get(key);
  if (v === unknown) r.pending.add(key);
  else if (
    typeof v !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v
  )
    r.errors.add("Supply a valid YYYY-MM-DD " + key);
}
export function quickbooks(r: Input) {
  const { get, errors, prod, warnings, api, call, pending } = r;
  if (api === "billPayload") {
    calendarDay(r, "date");
    if (get("dueDate") !== absent) calendarDay(r, "dueDate");
    const doc = get("documentNumber");
    if (typeof doc === "string" && doc.length > 21)
      errors.add("Limit documentNumber to 21 characters");
    const inspect = (key: string, v: ReturnType<typeof get>) => {
      if (v === unknown) pending.add(key);
      else if (key === "note" || key === "description") {
        if (typeof v !== "string" || v.length > 4000)
          errors.add("Supply " + key + " up to 4000 characters");
      } else if (key === "amount") {
        if (
          typeof v !== "string" ||
          !/^\d{1,12}\.\d{2}$/.test(v) ||
          Number(v) <= 0 ||
          Number(v).toFixed(2) !== v
        )
          errors.add("Use positive USD line amounts with exactly two decimals");
      } else if (typeof v !== "string" || !/^\d{1,30}$/.test(v))
        errors.add("Supply a 1–30 digit " + key);
    };
    inspect("vendorId", get("vendorId"));
    inspect("note", get("note"));
    const lines = call.members?.("lines", "list");
    if (!lines) pending.add("bill lines");
    else if (!lines.length || lines.length > 100)
      errors.add("Supply 1–100 bill lines");
    for (const line of lines ?? [])
      for (const key of ["amount", "accountId", "description", "customerId"]) {
        const v = line.literal(key);
        if (key !== "customerId" || v !== absent) inspect(key, v);
      }
    return;
  }
  const realm = get("realmId");
  if (typeof realm === "string" && !/^[0-9]{1,30}$/.test(realm))
    errors.add("Use the 1–30 digit QuickBooks company realmId");
  if (prod && get("environment") === "sandbox")
    warnings.add(
      "Verify the sandbox company is intentional before posting bills",
    );
}
export function procore(r: Input) {
  const { get, object, prod, warnings, call, errors, pending, api } = r;
  if (api === "deliveryLogPayload") {
    calendarDay(r, "date");
    for (const key of [
      "contents",
      "comments",
      "deliveryFrom",
      "trackingNumber",
    ]) {
      const v = get(key);
      if (v === unknown) pending.add(key);
      else if (typeof v !== "string" || v.length > 10000)
        errors.add("Supply " + key + " up to 10000 characters");
    }
    for (const [key, max] of [
      ["timeHour", 23],
      ["timeMinute", 59],
    ] as const) {
      r.required(key);
      r.limit(key, 0);
      r.range(key, max, 0);
    }
    for (const key of ["vendorId", "locationId"]) {
      const v = get(key);
      if (v === unknown) pending.add(key);
      else if (
        v !== absent &&
        !(typeof v === "string" && /^[1-9][0-9]{0,18}$/.test(v)) &&
        !(typeof v === "number" && v > 0 && Number.isSafeInteger(v))
      )
        errors.add("Supply a positive Procore " + key);
    }
    if (get("uploadIds") !== absent) {
      const ids = call.members?.("uploadIds", "list");
      if (!ids) {
        if (get("uploadIds") === unknown) pending.add("uploadIds");
        else errors.add("Supply a list of upload IDs");
      } else {
        const seen = new Set<string>();
        if (ids.length > 10) errors.add("Attach at most 10 uploads");
        for (const id of ids) {
          const v = id.literal("$self");
          if (v === unknown) pending.add("upload ID");
          else if (
            typeof v !== "string" ||
            !/^([0-9A-HJKMNP-TV-Z]{26}|[a-f0-9-]{36})$/i.test(v) ||
            seen.has(v)
          )
            errors.add("Use distinct Procore upload IDs");
          else seen.add(v);
        }
      }
    }
    return;
  }
  if (get("signal") !== absent && object("signal"))
    errors.add("Pass an AbortSignal from an AbortController");
  if (prod && get("environment") === "sandbox")
    warnings.add("Confirm the Procore sandbox is intentional for this project");
  const token = call.returnLiteral?.("accessToken");
  if (typeof token === "string" && !token.trim())
    errors.add("Return a nonblank Procore access token");
}
