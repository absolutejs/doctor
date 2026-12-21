import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { lt, valid } from "semver";
const pkg = "@absolutejs/egress";
const apis = new Map([
  [
    pkg,
    ["createEgressFetch", "createEgressPolicy", "createPinnedHttpsTransport"],
  ],
  [pkg + "/transport", ["pinnedPublicRequest"]],
]);
export function egressApis(name: string) {
  return name === pkg ? [...apis] : [];
}
export function inspectEgress(
  call: ImportedCall,
  loc: SourceLocation,
  name: string,
  production: boolean,
  version?: string,
): Check | undefined {
  const api = call.name;
  if (name !== pkg || call.method || !apis.get(call.from)?.includes(api))
    return;
  const errors = new Set<string>(),
    warnings = new Set<string>();
  let pending = false;
  const prod = production && !call.outsideProduction;
  if (version && valid(version) && lt(version, "0.4.0"))
    warnings.add(
      "Upgrade Egress to 0.4 for bounded requests and redirect controls",
    );
  const low = api === "pinnedPublicRequest";
  const get = (key: string) =>
    low ? (call.argumentLiteral?.(1, key) ?? unknown) : call.literal(key);
  if (!low && call.invalidOptions) errors.add("Expected configuration object");
  function integer(
    key: string,
    minimum = 1,
    maximum = Number.MAX_SAFE_INTEGER,
    required = false,
  ) {
    const value = get(key);
    if (value === unknown) pending = true;
    else if (value === absent && !required) return;
    else if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < minimum ||
      value > maximum
    )
      errors.add("Check " + key);
  }
  function list(key: string, test: (v: unknown) => boolean, required = false) {
    const value = get(key);
    if (value === absent && !required) return;
    const members = call.members?.(key, "list");
    if (!members) {
      if (value !== unknown || call.objectLiteral?.(key))
        errors.add("Supply a list for " + key);
      else pending = true;
      return;
    }
    for (const item of members) {
      const v = item.literal("$self");
      if (v === unknown) pending = true;
      else if (!test(v)) errors.add("Check " + key);
    }
  }
  function hook(key: string, required = false) {
    const fn = call.callback?.(key);
    if (fn === false || (fn === absent && required)) errors.add("Check " + key);
    else if (fn === unknown) pending = true;
  }
  if (api === "createEgressPolicy") {
    list(
      "allowedHosts",
      (v) => {
        if (typeof v !== "string") return false;
        const host = v.replace(/^\*\./, "").toLowerCase();
        if (
          !host ||
          host.endsWith(".") ||
          host.length > 253 ||
          (v.startsWith("*.") && (!host.includes(".") || /^[\d.]+$/.test(host)))
        )
          return false;
        if (
          !host.startsWith("[") &&
          !host
            .split(".")
            .every((part) =>
              /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part),
            )
        )
          return false;
        return (
          URL.canParse("https://" + host) &&
          new URL("https://" + host).hostname === host
        );
      },
      true,
    );
    list(
      "allowedPorts",
      (v) =>
        typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 65535,
    );
    list(
      "allowedMethods",
      (v) =>
        typeof v === "string" &&
        /^[A-Z]+$/.test(v) &&
        !["CONNECT", "TRACE", "TRACK"].includes(v),
    );
    hook("resolver", true);
    hook("now");
  } else {
    integer("maxResponseBytes", 1, Number.MAX_SAFE_INTEGER, low);
    if (api === "createEgressFetch") {
      integer("maxRequestBytes");
      integer("maxRedirects", 0, 20);
      integer("timeoutMs", 1, 2147483647);
      list(
        "allowedRedirectOrigins",
        (v) =>
          typeof v === "string" &&
          URL.canParse(v) &&
          v.startsWith("https://") &&
          new URL(v).origin === v,
      );
      hook("credentials");
      hook("audit");
      if (call.globalFetch?.("transport"))
        errors.add("Use createPinnedHttpsTransport instead of global fetch");
      for (const [key, expected] of [
        ["policy", "createEgressPolicy"],
        ["transport", "createPinnedHttpsTransport"],
      ] as const) {
        const f = call.factory(key);
        if (
          f === absent ||
          (typeof f !== "symbol" &&
            f.from === pkg &&
            (f.asValue || f.name !== expected))
        )
          errors.add("Supply " + key + " from " + expected);
        else if (f === unknown || (typeof f !== "symbol" && f.from !== pkg)) {
          if (key === "transport" && prod)
            warnings.add(
              "Verify custom transport pinning, TLS identity, cancellation and manual redirects",
            );
          else pending = true;
        }
      }
    } else {
      integer("maxResponseHeaderBytes", 1, 1048576);
      if (!low) hook("request");
      if (prod && get("request") !== absent)
        warnings.add("Verify custom request pinning and TLS identity");
      if (low) {
        for (const key of ["hostname", "address"]) {
          const v = get(key);
          if (v === unknown) pending = true;
          else if (typeof v !== "string" || !v.trim())
            errors.add("Supply " + key);
        }
        if (prod)
          warnings.add(
            "Review low-level destination authorization, all DNS answers and redirects",
          );
      }
    }
  }
  return {
    id: pkg + "/policy/" + api + "/" + loc.id,
    package: pkg,
    label: api,
    source: {
      file: loc.path,
      line: loc.line,
      kind: "factory",
      api,
      from: call.from,
      factory: api,
    },
    status: errors.size
      ? "fail"
      : warnings.size
        ? "warn"
        : pending
          ? "skip"
          : "ok",
    detail:
      [...errors, ...warnings].join(". ") ||
      (pending
        ? "Check dynamic Egress options at runtime."
        : "Static Egress settings checked. No network calls made."),
  };
}
