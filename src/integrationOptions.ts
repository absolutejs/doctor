import { absent, unknown } from "./source.js";
import type { Input } from "./packageChecks.js";
import {
  arg,
  choice,
  flag,
  list,
  nonblank,
  numberIn,
  validate,
} from "./integrationInputs.js";

export function analytics(r: Input) {
  if (r.api !== "quantile") return;
  for (const n of list(r, 0) ?? [])
    validate(
      r,
      n.literal("$self"),
      "finite observations",
      (v) => typeof v === "number" && Number.isFinite(v),
    );
  validate(
    r,
    arg(r, 1),
    "a quantile between zero and one",
    numberIn(0, 1, false),
  );
}
export function attribution(r: Input) {
  if (r.api !== "createAttributionStore") return;
  r.optionalText("key");
  if (r.get("storage") !== absent)
    r.methods("storage", "getItem", "setItem", "removeItem");
}
export function audience(r: Input) {
  for (const key of ["name", "bio", "content"])
    if (r.get(key) !== absent)
      validate(r, r.get(key), "text for " + key, (v) => typeof v === "string");
  if (r.get("posts") !== absent)
    for (const post of list(r, 0, "posts") ?? [])
      validate(
        r,
        post.literal("$self"),
        "text posts",
        (v) => typeof v === "string",
      );
  if (r.get("signals") !== absent) r.object("signals");
}
export function blog(r: Input) {
  if (r.api === "defineAuthor") {
    validate(
      r,
      r.get("id"),
      "a lowercase hyphenated author ID",
      (v) =>
        typeof v === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.trim()),
    );
    if (r.get("kind") !== absent) choice(r, "kind", ["organization", "person"]);
    r.endpoint("avatarUrl", true);
    r.endpoint("url", true);
  } else {
    const prefix = r.api === "createBlog" ? "site." : "";
    r.endpoint(prefix + "baseUrl");
    for (const key of [
      "basePath",
      "feed.paths.atom",
      "feed.paths.json",
      "feed.paths.rss",
    ]) {
      const value = r.get(prefix + key);
      if (value !== absent)
        validate(
          r,
          value,
          key + " without query or fragment",
          (v) => typeof v === "string" && !/[?#]/.test(v),
        );
    }
  }
}
export function chat(r: Input) {
  if (!r.call.objectLiteral?.("$self")) return;
  r.text("account.connectionId");
  r.text("account.provider");
  r.callback("listConversations");
  r.callback("listMessages");
  r.callback("readChanges", true);
  if (r.get("readChanges") === absent)
    r.warnings.add("This adapter will return unsupported for incremental sync");
}
export function matrix(r: Input) {
  const token = r.get("accessToken");
  if (typeof token === "string" && /[\r\n]/.test(token))
    r.errors.add("Remove line breaks from the Matrix token");
}
export function promoStandards(r: Input) {
  for (const key of ["inventory", "purchaseOrder", "media"]) {
    r.endpoint("transport." + key + "Endpoint");
    r.optionalText("transport.soapAction." + key);
  }
  if (r.get("mapper") !== absent && r.object("mapper")) {
    for (const key of ["Inventory", "PurchaseOrder", "MediaContent"]) {
      const build = "mapper.build" + key + "Envelope",
        parse = "mapper.parse" + key;
      r.callback(build, true);
      r.callback(parse, true);
      if (
        key !== "MediaContent" &&
        [r.get(build), r.get(parse)].filter((v) => v === absent).length === 1
      )
        r.warnings.add("Pair the " + key + " envelope builder and parser");
    }
  }
}
export function devices(r: Input) {
  choice(r, "runtime", ["web", "ssr", "capacitor", "expo", "test"]);
  r.methods("lifecycle", "getState", "onChange");
  r.methods("links", "getLaunchUrl", "onOpen", "openExternal");
  r.methods("network", "getStatus", "onChange");
  r.methods("platform", "getInfo");
  r.methods("storage", "clear", "get", "keys", "remove", "set");
}
export function e2ee(r: Input) {
  validate(
    r,
    r.get("packageName"),
    "a provider package name",
    (v) =>
      typeof v === "string" &&
      /^@absolutejs\/e2ee-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v),
  );
  function set(key: string, allowed?: string[]) {
    const items = list(r, 0, key),
      seen = new Set<string>();
    if (items?.length === 0)
      r.errors.add("Supply at least one " + key + " entry");
    for (const entry of items ?? []) {
      const v = entry.literal("$self");
      validate(
        r,
        v,
        "unique supported entries in " + key,
        (x) =>
          typeof x === "string" &&
          !!x.trim() &&
          !seen.has(x) &&
          (!allowed || allowed.includes(x)),
      );
      if (typeof v === "string") seen.add(v);
    }
    return seen;
  }
  set("roles", [
    "envelope",
    "key-custody",
    "messaging",
    "recovery",
    "transport",
  ]);
  set("runtimes", [
    "browser",
    "bun",
    "capacitor-android",
    "capacitor-ios",
    "node",
  ]);
  set("protocols");
  if (!r.call.objectLiteral?.("security")) return;
  const modes = set("security.supportedModes", [
    "managed-recovery",
    "strict-e2ee",
  ]);
  for (const k of [
    "forwardSecrecy",
    "operatorCanDecrypt",
    "postCompromiseSecurity",
    "postQuantum",
  ])
    flag(r, "security." + k, false);
  choice(r, "security.privateKeyProtection", [
    "exportable",
    "non-exportable",
    "provider-managed",
  ]);
  choice(r, "security.assurance", ["audited", "experimental", "reviewed"]);
  if (r.get("security.assurance") === "audited") set("security.auditUrls");
  if (modes.has("strict-e2ee") && r.get("security.operatorCanDecrypt") === true)
    r.errors.add("Strict E2EE excludes operator decryption");
}
export function mls(r: Input) {
  r.methods(
    "authenticationService",
    "issueDeviceCredential",
    "sameIdentity",
    "validateDeviceCredential",
  );
  r.callback("now", true);
  r.callback("randomId", true);
}
export function webcrypto(r: Input) {
  if (r.api === "generateWebCryptoRecipientKeyPair") {
    const v = arg(r, 0);
    if (v !== absent)
      validate(
        r,
        v,
        "a boolean extractable flag",
        (v) => typeof v === "boolean",
      );
    if (r.prod && v === true)
      r.warnings.add("Review production private key export permissions");
  } else flag(r, "allowExtractablePrivateKeys");
}
export function enrich(r: Input) {
  r.secondary("maxCandidates", 1);
  r.secondCallback("verifier");
  const pattern = arg(r, 1, "knownPattern");
  if (pattern !== absent)
    validate(
      r,
      pattern,
      "a known email pattern",
      (v) =>
        typeof v === "string" &&
        [
          "first.last",
          "firstlast",
          "flast",
          "first",
          "first_last",
          "f.last",
          "first-last",
          "last.first",
          "lastf",
          "last",
          "firstl",
          "fl",
        ].includes(v),
    );
  for (const key of ["firstName", "lastName", "fullName"]) r.optionalText(key);
}
export function docusign(r: Input) {
  if (r.api === "docusign") {
    validate(
      r,
      r.get("baseUri"),
      "the HTTPS docusign.net account origin from userinfo",
      (v) => {
        const u = typeof v === "string" ? URL.parse(v) : null;
        return (
          !!u &&
          u.protocol === "https:" &&
          /(^|\.)docusign\.net$/.test(u.hostname) &&
          !u.username &&
          !u.password &&
          u.pathname === "/"
        );
      },
    );
  } else if (r.prod && r.get("environment") === "sandbox")
    r.warnings.add("Confirm DocuSign sandbox use in production");
}
export function dropboxSign(r: Input) {
  if (r.api !== "dropboxSign") return;
  if (r.get("apiKey") !== absent && r.get("accessToken") !== absent) {
    if (r.call.callback?.("accessToken") !== true) r.text("accessToken");
    if (r.prod)
      r.warnings.add("Dropbox Sign prefers the access token over the API key");
  }
}
export function handoff(r: Input) {
  if (r.get("store") !== absent) r.methods("store", "append");
}
export function transparency(r: Input) {
  r.callback("now", true);
  r.limit("maxEvidenceAgeMs", 0);
  r.object("provider.manifest");
  r.methods("provider", "monitor", "search", "update");
  r.methods("store", "load", "save");
}
export function memoryTransparency(r: Input) {
  r.callback("now", true);
}
export function bridge(r: Input) {
  const server = r.get("server");
  if (typeof server === "string") {
    const url = URL.parse(server),
      poll =
        r.api === "runBridgeHttpPoll" || r.get("transport") === "http-poll";
    if (
      !url ||
      url.username ||
      url.password ||
      !(
        poll ? ["http:", "https:"] : ["http:", "https:", "ws:", "wss:"]
      ).includes(url.protocol)
    )
      r.errors.add(
        "Supply a credential-free bridge URL for the selected transport",
      );
    else if (r.prod && ["http:", "ws:"].includes(url.protocol))
      r.warnings.add("Use HTTPS or WSS for the production bridge");
  }
  const path = r.get("socketPath");
  if (path !== absent)
    validate(
      r,
      path,
      "a root-relative WebSocket path",
      (v) => typeof v === "string" && /^\/(?![\/\\])/.test(v),
    );
  r.callback("log", true);
  r.callback("spawn", true);
  flag(r, "discoverPrinters");
  flag(r, "telemetry");
  if (r.api === "connectBridge") {
    r.limit("heartbeatMs");
    r.limit("telemetryBatchMs", 0);
  } else {
    r.callback("fetch", true);
    r.limit("intervalSeconds");
    flag(r, "once");
  }
}
export function partnership(r: Input) {
  const now = r.call.argumentCallback?.(2);
  if (now === unknown) r.pending.add("ledger clock");
  else if (now !== true && now !== absent)
    r.errors.add("Supply a ledger clock function");
  for (const key of ["identityRulesVersion", "fitRulesVersion", "staleBudget"])
    validate(
      r,
      arg(r, 1, key),
      "nonnegative integer policy." + key,
      numberIn(0),
    );
}
export function scopedState(r: Input) {
  if (r.call.isArray?.("$self")) r.errors.add("Supply a map of scoped fields");
  for (const field of r.call.members?.("$self", "registry") ?? []) {
    if (field.callback("value") === true)
      r.errors.add("Use structured-cloneable initial values for session state");
  }
}
export function epss(r: Input) {
  if (r.api === "batchEpssCves") {
    const items = list(r, 0);
    if (items?.length === 0) r.errors.add("Supply at least one CVE");
    for (const item of items ?? [])
      validate(
        r,
        item.literal("$self"),
        "CVE identifiers",
        (v) => typeof v === "string" && /^CVE-\d{4}-\d{4,}$/i.test(v.trim()),
      );
    r.secondary("maxBatchSize", 1);
    r.secondary("maxUrlLength", 1);
  } else r.endpoint("url");
  const date = r.api === "batchEpssCves" ? arg(r, 1, "date") : r.get("date");
  if (date !== absent)
    validate(
      r,
      date,
      "a calendar date in YYYY-MM-DD",
      (v) =>
        typeof v === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().startsWith(v),
    );
}
export function kev(r: Input) {
  if (r.api === "createKevAdapter") {
    r.endpoint("url");
    return;
  }
  const entries = list(r, 0, "vulnerabilities");
  validate(
    r,
    r.get("count"),
    "a KEV count matching the array",
    (v) => numberIn(0)(v) && (!entries || entries.length === v),
  );
  validate(
    r,
    r.get("dateReleased"),
    "a KEV release timestamp",
    (v) => typeof v === "string" && Number.isFinite(Date.parse(v)),
  );
  for (const e of entries ?? [])
    validate(
      r,
      e.literal("cveID"),
      "a KEV CVE identifier",
      (v) => typeof v === "string" && /^CVE-\d{4}-\d{4,}$/.test(v),
    );
}
export function osv(r: Input) {
  if (r.api === "normalizeOsvAdvisory") {
    for (const [name, v] of [
      ["modified", r.get("modified")],
      ["fetchedAt", arg(r, 1, "fetchedAt")],
    ] as const)
      validate(
        r,
        v,
        "a timestamp for " + name,
        (v) => typeof v === "string" && Number.isFinite(Date.parse(v)),
      );
    r.secondCallback("sourceUrl");
  } else {
    r.endpoint("apiUrl");
    for (const q of list(r, 0, "queries") ?? [])
      for (const k of [
        "commit",
        "package.ecosystem",
        "package.name",
        "package.purl",
        "version",
      ])
        if (q.literal(k) !== absent)
          validate(r, q.literal(k), "nonblank OSV " + k, nonblank);
  }
}
