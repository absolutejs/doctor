import { isIP } from "node:net";
import { lt, valid } from "semver";
import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const http = "@absolutejs/http",
  rate = "@absolutejs/rate-limit";
const algorithms = [
  "gcra",
  "tokenBucket",
  "fixedWindow",
  "slidingWindow",
  "combined",
  "memoryStore",
  "extractIp",
];
const maps = new Map<string, string[]>([
  [
    http,
    [
      "createAbsoluteHttpTransport",
      "createAbsoluteHttpClient",
      "installAbsoluteHttpTransport",
    ],
  ],
  [http + "/runtime", ["installAbsoluteHttpTransport"]],
  [http + "/web", ["createWebHttpTransport"]],
  [http + "/ssr", ["createSsrHttpTransport"]],
  [http + "/bun", ["withAbsoluteHttpTransport"]],
  [
    http + "/conformance",
    ["inspectAbsoluteHttpConformance", "assertAbsoluteHttpConformance"],
  ],
  [rate, ["rateLimit", ...algorithms]],
  [rate + "/core", algorithms],
  [rate + "/elysia", ["rateLimit"]],
  [rate + "/postgres", ["postgresStore", "sqlStore"]],
]);
export function networkApis(pkg: string) {
  return pkg === http || pkg === rate
    ? [...maps].filter(([k]) => k === pkg || k.startsWith(pkg + "/"))
    : [];
}
function safeOrigin(origin: string, prod: boolean) {
  try {
    const u = new URL(origin);
    return (
      !u.username &&
      !u.password &&
      !u.hostname.includes("*") &&
      [u.origin, u.origin + "/"].includes(origin) &&
      (u.protocol === "https:" ||
        (!prod &&
          u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)))
    );
  } catch {
    return false;
  }
}
function network(cidr: string) {
  const [ip, bits, ...extra] = cidr.split("/");
  const kind = ip && isIP(ip);
  return (
    !!kind &&
    !extra.length &&
    !ip!.includes("%") &&
    (bits === undefined ||
      (/^[1-9][0-9]{0,2}$/.test(bits) &&
        Number(bits) <= (kind === 4 ? 32 : 128)))
  );
}
export function inspectNetwork(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
): Check | undefined {
  const api = call.name;
  if (
    call.method ||
    !maps.get(call.from)?.includes(api) ||
    !networkApis(pkg).length
  )
    return;
  const prod = production && !call.outsideProduction;
  const errors = new Set<string>(),
    warnings = new Set<string>();
  const get = call.literal.bind(call);
  let dynamic = false;
  const minimum = pkg === http ? "0.1.0" : "0.10.0";
  if (version && valid(version) && lt(version, minimum))
    warnings.add("Review migration to " + minimum);
  function number(
    k: string,
    min = 1,
    max = Number.MAX_SAFE_INTEGER,
    required = false,
    fraction = false,
  ) {
    const v = get(k);
    if (v === unknown) {
      dynamic = true;
      return;
    }
    if (v === absent && !required) return;
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      (!fraction && !Number.isSafeInteger(v)) ||
      v < min ||
      v > max
    )
      errors.add("Check " + k);
  }
  if (
    call.invalidOptions &&
    ![
      "sqlStore",
      "withAbsoluteHttpTransport",
      "installAbsoluteHttpTransport",
    ].includes(api)
  )
    errors.add("Expected options object");
  if (pkg === http) {
    if (api === "createAbsoluteHttpClient") {
      number("timeoutMs", 1, 2147483647);
      number("maxResponseBytes");
      if (get("transport") === null) errors.add("Invalid transport");
    } else if (
      api === "installAbsoluteHttpTransport" ||
      api === "withAbsoluteHttpTransport"
    ) {
      const f = call.argumentAdapters?.(0, false)[0] ?? unknown;
      const runtime =
        typeof f !== "symbol" &&
        f.from === http &&
        f.name === "createAbsoluteHttpTransport"
          ? call.argumentFactoryLiteral?.(0, "runtime")
          : get("runtime");
      const ssr =
        runtime === "ssr" ||
        (typeof f !== "symbol" &&
          !f.asValue &&
          f.from === http + "/ssr" &&
          f.name === "createSsrHttpTransport");
      if (api === "installAbsoluteHttpTransport" && ssr)
        errors.add("Use request-scoped SSR instead of global installation");
      if (
        api === "withAbsoluteHttpTransport" &&
        (call.argumentCallback?.(1) === false ||
          call.argumentCallback?.(1) === absent)
      )
        errors.add("Supply a scope callback");
      if (!ssr && typeof runtime !== "string") dynamic = true;
      if (
        api === "withAbsoluteHttpTransport" &&
        typeof runtime === "string" &&
        !ssr
      )
        errors.add("Expected SSR transport");
    } else if (api.endsWith("Conformance")) {
      if (prod && get("exerciseProvider") === true)
        warnings.add("Only exercise a controlled fixture provider");
    } else {
      const origin = get("origin");
      if (origin === unknown) dynamic = true;
      else if (
        !(origin === absent && api === "createWebHttpTransport") &&
        (typeof origin !== "string" || !safeOrigin(origin, prod))
      )
        errors.add("Use an exact trusted HTTPS origin");
      if (api === "createAbsoluteHttpTransport") {
        const runtime = get("runtime");
        if (runtime === unknown) dynamic = true;
        else if (
          typeof runtime !== "string" ||
          !["web", "native", "ssr", "test"].includes(runtime)
        )
          errors.add("Check runtime");
      }
      if (call.callback?.("fetch") === false)
        errors.add("Expected fetch callback");
      else if (prod && get("fetch") !== absent)
        warnings.add(
          "Verify custom fetch honors redirect rejection and cancellation",
        );
    }
  } else if (api === "rateLimit" || api === "extractIp") {
    number("trustedProxies", 0, 128);
    number("ipv6Prefix", 0, 128);
    const hops = get("trustedProxies"),
      list = call.members?.("trustedProxyCidrs", "list");
    if (list) {
      if (!list.length) errors.add("Supply trustedProxyCidrs");
      for (const item of list) {
        const cidr = item.literal("$self");
        if (cidr === unknown) dynamic = true;
        else if (typeof cidr !== "string" || !network(cidr))
          errors.add("Check trustedProxyCidrs");
      }
    } else if (get("trustedProxyCidrs") === unknown) dynamic = true;
    else if (
      get("trustedProxyCidrs") !== absent ||
      (typeof hops === "number" && hops > 0)
    )
      errors.add("Supply trustedProxyCidrs for every trusted hop");
    const header = get("clientIpHeader");
    if (header === unknown) dynamic = true;
    else if (
      header !== absent &&
      ((hops !== 1 && hops !== unknown) ||
        typeof header !== "string" ||
        !/^[a-z0-9-]+$/i.test(header) ||
        /^(authorization|cookie|proxy-authorization|x-forwarded-for)$/i.test(
          header,
        ))
    )
      errors.add("Check clientIpHeader and single-hop trust");
    if (api === "rateLimit") {
      const key = get("key");
      if (key !== absent && key !== "ip") {
        if (key !== unknown)
          errors.add(
            "Use ip or a verified identity callback instead of a raw credential key",
          );
        else if (prod)
          warnings.add(
            "Verify custom identity before admission and keep credentials out of keys",
          );
      }
      if (call.callback?.("cost") !== true)
        number("cost", 0, Number.MAX_SAFE_INTEGER, false, true);
      const namespace = get("namespace");
      if (
        namespace !== absent &&
        namespace !== unknown &&
        (typeof namespace !== "string" ||
          !namespace.trim() ||
          namespace.startsWith("@absolutejs/combined/"))
      )
        errors.add("Check namespace");
      if (get("algorithm") === absent || get("algorithm") === null)
        errors.add("Supply algorithm");
      if (prod && (get("store") === absent || get("store") === null))
        warnings.add("Review store capacity and shared quotas across replicas");
    }
  } else if (api === "memoryStore") {
    number("maxKeys");
    number("defaultTtlMs");
    if (prod)
      warnings.add("Review LRU eviction of active keys and per-process limits");
  } else if (api === "combined") {
    const children = call.members?.("algorithms", "list");
    if (!children && get("algorithms") === unknown) dynamic = true;
    else if (!children?.length)
      errors.add("Supply at least one synchronous algorithm");
  } else if (api === "tokenBucket") {
    number("capacity", 1, Number.MAX_SAFE_INTEGER, true);
    number("refillPerSecond", 0, Number.MAX_VALUE, true, true);
  } else if (
    api === "fixedWindow" ||
    api === "slidingWindow" ||
    api === "gcra"
  ) {
    number("periodMs", 1, Number.MAX_SAFE_INTEGER, true);
    number("requestsPerPeriod", 1, Number.MAX_SAFE_INTEGER, true);
    if (api === "gcra") {
      number("burst", 0, Number.MAX_SAFE_INTEGER - 1);
      const count = get("requestsPerPeriod"),
        period = get("periodMs");
      if (
        typeof count === "number" &&
        typeof period === "number" &&
        count > period * 1e6
      )
        errors.add("Emission interval below one nanosecond");
    }
  } else {
    const table = api === "sqlStore" ? call.argumentLiteral?.(1) : get("table");
    if (table === unknown) dynamic = true;
    else if (
      table !== absent &&
      (typeof table !== "string" || !/^[a-z_][a-z0-9_]*$/.test(table))
    )
      errors.add("Check SQL table name");
  }
  if (dynamic && prod) warnings.add("Verify dynamic settings at runtime");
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
        : dynamic
          ? "skip"
          : "ok",
    detail:
      [...errors, ...warnings].join(". ") ||
      (dynamic
        ? "Dynamic configuration needs review."
        : "Static options checked offline."),
  };
}
