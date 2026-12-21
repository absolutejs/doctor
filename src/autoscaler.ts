import { absent, unknown, type ImportedCall } from "./source.js";
export const scaler = "@absolutejs/autoscaler";
type Value = ReturnType<ImportedCall["literal"]>;
export function inspectScaler(
  call: ImportedCall,
  production: boolean,
  current: boolean,
  errors: string[],
  warnings: string[],
  pending: Set<string>,
) {
  const get = call.literal;
  if (!current) {
    warnings.push(
      "Upgrade Autoscaler to 0.4 for timestamped evidence and shared fleet claims",
    );
    return;
  }
  function number(
    key: string,
    value: Value,
    min = 0,
    optional = false,
    integer = false,
    max = Infinity,
  ) {
    if (optional && value === absent) return;
    if (value === unknown) {
      pending.add(key);
      return;
    }
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (integer && !Number.isSafeInteger(value))
    ) {
      errors.push("Invalid " + key);
      return;
    }
    return value;
  }
  function text(key: string, value: Value) {
    if (value === unknown) pending.add(key);
    else if (
      typeof value !== "string" ||
      !value.trim() ||
      value.trim() !== value
    )
      errors.push("Supply a nonblank, trimmed " + key);
    else return value;
  }
  function reader(
    key: string,
    value: ReturnType<NonNullable<ImportedCall["callback"]>> | undefined,
  ) {
    if (value === unknown) pending.add(key);
    else if (value !== true) errors.push("Supply a callable " + key);
  }
  function observation(field: string, value: Value | undefined) {
    if (value === undefined || value === unknown) return;
    number("observation " + field, value, 0, false, field === "observedAt");
  }
  if (call.name === "ratioSignal") {
    for (const field of ["value", "observedAt"])
      observation(field, call.argumentOutput?.(2, field));
    text("signal name", call.argumentLiteral!(0));
    number("ratio target", call.argumentLiteral!(1), Number.MIN_VALUE);
    reader("ratio reader", call.argumentCallback?.(2));
    number("weight", call.argumentLiteral!(3, "weight"), 0, true);
    return;
  }
  if (call.name === "createSqliteFleetStore") {
    if (call.argumentLiteral?.(0) !== unknown)
      errors.push("Supply a dedicated SQLite connection");
    else pending.add("SQLite persistence and autocommit");
    return;
  }
  if (call.name === "createMemoryFleetStore") {
    if (production)
      warnings.push(
        "Memory state loses outstanding claims on restart. Use a shared durable fleet store",
      );
    return;
  }
  function policy(prefix: string) {
    const min = number("min", get(prefix + "min"), 0, false, true);
    const max = number("max", get(prefix + "max"), 0, false, true);
    if (min !== undefined && max !== undefined && max < min)
      errors.push("Set max at least as high as min");
    const band = (name: string, lower: number) => {
      const key = prefix + name + ".";
      number(name + ".step", get(key + "step"), 1, true, true);
      number(name + ".cooldownMs", get(key + "cooldownMs"), 0, true, true);
      return number(name + ".threshold", get(key + "threshold"), lower);
    };
    const up = band("scaleUp", Number.MIN_VALUE),
      down = band("scaleDown", 0);
    if (up !== undefined && down !== undefined && down >= up)
      errors.push("Keep scaleDown below scaleUp");
  }
  if (call.invalidOptions) errors.push("Supply an options object");
  if (call.name === "createPolicy") return policy("");
  text("fleetId", get("fleetId"));
  number("maxSignalAgeMs", get("maxSignalAgeMs"), 1, false, true);
  for (const key of ["intervalMs", "readTimeoutMs", "actuatorTimeoutMs"])
    number(key, get(key), 1, true, true, 2147483647);
  const store = call.factory("store");
  if (get("store") !== unknown || call.isArray?.("store"))
    errors.push("Supply a fleet store");
  else if (call.objectLiteral?.("store")) {
    for (const key of ["read", "compareAndSet"])
      reader("store." + key, call.callback?.("store." + key));
  } else if (
    typeof store === "symbol" ||
    !(
      (store.from === scaler && store.name === "createMemoryFleetStore") ||
      (store.from === scaler + "/sqlite" &&
        store.name === "createSqliteFleetStore")
    )
  )
    pending.add("fleet store");
  const source = call.factory("policy");
  if (call.objectLiteral?.("policy")) policy("policy.");
  else if (get("policy") !== unknown || call.isArray?.("policy"))
    errors.push("Supply a policy");
  else if (
    typeof source === "symbol" ||
    source.from !== scaler ||
    source.name !== "createPolicy"
  )
    pending.add("policy");
  if (call.objectLiteral?.("actuator")) {
    for (const method of ["list", "spawn", "drain", "terminate"])
      reader("actuator." + method, call.callback?.("actuator." + method));
  } else if (get("actuator") !== unknown || call.isArray?.("actuator"))
    errors.push("Supply an actuator");
  else pending.add("actuator");
  const strategy = get("combine");
  if (strategy === unknown) {
    if (call.callback?.("combine") === true)
      text("policyVersion", get("policyVersion"));
    else pending.add("combine");
  } else if (strategy !== absent && strategy !== "max" && strategy !== "avg")
    errors.push("Use max, avg or a versioned combiner");
  const signals = call.members?.("signals", "list");
  if (!signals) {
    if (get("signals") !== unknown || call.objectLiteral?.("signals"))
      errors.push("Supply a signals array");
    else pending.add("signals");
    return;
  }
  if (!signals.length)
    warnings.push("Without signals only hard capacity bounds apply");
  const names = new Set<string>();
  let zero = 0;
  for (const item of signals) {
    const ratio = item.factoryArgument?.(scaler, "ratioSignal", 0);
    if (ratio !== undefined) {
      const name = text("signal name", ratio);
      if (name && names.has(name)) errors.push("Use unique signal names");
      if (name) names.add(name);
      if (item.factoryArgument?.(scaler, "ratioSignal", 3, "weight") === 0)
        zero++;
      continue;
    }
    if (!item.object("$self")) {
      if (item.literal("$self") !== unknown) errors.push("Invalid signal");
      else pending.add("signal definitions");
      continue;
    }
    const name = text("signal name", item.literal("name"));
    if (name && names.has(name)) errors.push("Use unique signal names");
    if (name) names.add(name);
    reader("signal reader", item.callback("read"));
    for (const field of ["score", "observedAt"])
      observation(field, item.returnedField?.("read", field));
    if (number("weight", item.literal("weight"), 0, true) === 0) zero++;
  }
  if (strategy === "avg" && zero && zero === signals.length)
    errors.push("Set at least one positive average weight");
}
