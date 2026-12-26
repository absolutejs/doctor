import type { Input } from "./packageChecks.js";
import { absent, unknown } from "./source.js";

export function search({
  endpoint,
  prod,
  warnings,
  limit,
  api,
  optionalText,
  call,
  pending,
  errors,
  secondary,
  secondCallback,
  range,
  get,
}: Input) {
  if (api === "createPlaywrightWebRenderer") {
    optionalText("executablePath");
    optionalText("userAgent");
    const sandbox = get("chromiumSandbox");
    if (sandbox === unknown) pending.add("chromiumSandbox");
    else if (sandbox !== absent && typeof sandbox !== "boolean")
      errors.add("Set chromiumSandbox to a boolean");
    else if (prod && sandbox !== true)
      warnings.add(
        "Enable Chromium sandboxing where supported and isolate the browser worker",
      );
    return;
  }
  if (call.from === "@absolutejs/search/web") {
    if (api === "createRobotsPolicy") {
      const user = get("userAgent");
      if (typeof user === "string" && !/^[A-Za-z_-]/.test(user.trim()))
        errors.add("Begin userAgent with a robots product token");
      limit("cacheMs", 0);
    } else {
      endpoint("endpoint");
      limit("fallbackReserveMs", 0);
      const timeout = get("timeoutMs"),
        reserve = get("fallbackReserveMs");
      if (
        get("fallback") !== absent &&
        typeof reserve === "number" &&
        typeof timeout === "number" &&
        timeout <= reserve
      )
        errors.add("Reserve less time for fallback than the reader timeout");
    }
    if (get("allowedRedirectOrigins") !== absent) {
      const origins = call.members?.("allowedRedirectOrigins", "list");
      if (!origins) {
        if (get("allowedRedirectOrigins") === unknown)
          pending.add("redirect origins");
        else errors.add("Supply a list of allowed redirect origins");
      }
      for (const entry of origins ?? []) {
        const v = entry.literal("$self");
        if (v === unknown) pending.add("redirect origin");
        else
          try {
            if (
              typeof v !== "string" ||
              new URL(v).origin !== v ||
              !/^https?:/.test(v)
            )
              throw Error();
          } catch {
            errors.add(
              "Use exact redirect origins without credentials or paths",
            );
          }
      }
    }
    return;
  }
  if (api === "createSearchHealthChecks") {
    for (const key of ["warnShare", "quotaShare"]) {
      range(key, 1, 0);
      if (get(key) === unknown) pending.add(key);
      else if (get(key) !== absent && typeof get(key) !== "number")
        errors.add("Use a numeric share for " + key);
    }
  } else if (api === "withSearchCache") {
    pending.add("search provider");
    const scope = call.argumentLiteral?.(1, "scope");
    if (scope === unknown) pending.add("cache scope");
    else if (typeof scope !== "string" || !scope.trim())
      errors.add("Set a nonblank search cache scope for this tenant");
    secondary("capacity", 1);
    secondary("ttlMs", 0);
    secondary("emptyTtlMs", 0);
    secondCallback("now");
    if (call.argumentLiteral?.(1, "store") !== absent) {
      secondCallback("store.get", false);
      secondCallback("store.set", false);
    }
  } else {
    optionalText("apiVersion");
    for (const key of ["apiVersion", "apiKey"]) {
      const v = get(key);
      if (typeof v === "string" && /[\r\n]/.test(v))
        errors.add("Remove line breaks from the Brave " + key + " header");
    }
  }
}
