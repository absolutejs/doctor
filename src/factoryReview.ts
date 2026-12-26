import type { Check } from "./index.js";
import {
  unknown,
  absent,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

export function factoryReview(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  group: string,
) {
  const api = call.method ? call.name + "." + call.method : call.name;
  const prod = production && !call.outsideProduction;
  const errors = new Set<string>(),
    warnings = new Set<string>(),
    pending = new Set<string>();
  const get = (key: string) => call.literal(key);
  function required(key: string) {
    const value = get(key);
    if (value === absent || value === null) {
      errors.add("Provide " + key);
      return false;
    }
    return true;
  }
  function object(key: string) {
    if (!required(key)) return false;
    if (
      get(key) !== unknown ||
      call.isArray?.(key) ||
      call.callback?.(key) === true
    ) {
      errors.add("Use an object for " + key);
      return false;
    }
    if (!call.objectLiteral?.(key)) {
      pending.add(key);
      return false;
    }
    return true;
  }
  function text(key: string) {
    const v = get(key);
    if (v === unknown && !call.objectLiteral?.(key) && !call.isArray?.(key))
      pending.add(key);
    else if (typeof v !== "string" || !v.trim())
      errors.add("Provide nonblank " + key);
  }
  function callback(key: string, optional = false) {
    const v = call.callback?.(key);
    if (v === unknown) pending.add(key);
    else if (v !== true && !(optional && v === absent))
      errors.add("Provide a function for " + key);
  }
  function limit(key: string, minimum = 1) {
    const value = get(key);
    if (value === absent) return;
    if (value === unknown && !call.objectLiteral?.(key) && !call.isArray?.(key))
      pending.add(key);
    else if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < minimum
    )
      errors.add("Use a safe integer of at least " + minimum + " for " + key);
  }
  function finish(): Check {
    const detail = [
      ...errors,
      ...warnings,
      ...(pending.size
        ? ["Review dynamic configuration: " + [...pending].join(", ")]
        : []),
    ].join(". ");
    return {
      id: pkg + "/" + group + "/" + api + "/" + loc.id,
      label: api,
      package: pkg,
      status: errors.size
        ? "fail"
        : warnings.size
          ? "warn"
          : pending.size
            ? "skip"
            : "ok",
      detail:
        detail || "Static wiring checked. Verify runtime behavior separately.",
      source: {
        kind: "factory",
        file: loc.path,
        line: loc.line,
        from: call.from,
        api,
        factory: call.name,
      },
    };
  }

  return {
    api,
    prod,
    errors,
    warnings,
    pending,
    get,
    structured: (key: string) =>
      call.objectLiteral?.(key) ||
      call.isArray?.(key) ||
      call.callback?.(key) === true,
    required,
    object,
    text,
    callback,
    limit,
    finish,
  };
}
