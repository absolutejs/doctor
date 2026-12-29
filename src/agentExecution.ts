import { commerceContracts } from "./commerceContracts.js";
import { platformContracts } from "./platformContracts.js";
import { auditContracts } from "./auditContracts.js";
import { protocolContracts } from "./protocolContracts.js";
import { extensionRules } from "./exchangeExtensions.js";
import {
  memory,
  inbox,
  exchangeRequest,
  discovery,
  trust,
  reports,
} from "./agentContracts.js";
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

type Review = ReturnType<typeof factoryReview>;
type Rule = {
  version: string;
  names: string[];
  methods?: string[] | Record<string, string[]>;
  inspect: (r: Review, c: ImportedCall) => void;
};
const rules: Record<string, Rule> = {
  ...extensionRules,
  ...protocolContracts,
  ...auditContracts,
  ...commerceContracts,
  ...platformContracts,
  "agent-memory": {
    version: "0.3.0",
    names: ["createAgentMemory"],
    methods: ["put", "get"],
    inspect: memory,
  },
  "agent-inbox": {
    version: "0.5.0",
    names: ["createAgentInboxWebhookHandler"],
    inspect: inbox,
  },
  "agent-discovery": {
    version: "0.3.0",
    names: ["submitAgentDocument"],
    inspect: discovery,
  },
  "agent-exchange": {
    version: "0.8.0",
    names: ["validateAgentExchangeInput", "validateAgentExchangeRequest"],
    inspect: exchangeRequest,
  },
  "agent-trust": {
    version: "0.3.0",
    names: ["compileGuardedAgentContext"],
    inspect: trust,
  },
  "agent-conformance": {
    version: "0.17.0",
    names: ["inspectAgentConformance"],
    inspect: reports,
  },
  agency: {
    version: "0.9.2",
    names: ["createAgentDelegationAuthority"],
    methods: ["issue", "delegate"],
    inspect: delegation,
  },
  execution: {
    version: "0.18.0",
    names: ["createAgentRuntimeEffectExecutor"],
    inspect: executor,
  },
  agent: {
    version: "0.53.0",
    names: ["defineAgentStack"],
    methods: ["get"],
    inspect: stack,
  },
  "agent-control": {
    version: "0.8.1",
    names: ["createAgentPlaygroundHandler"],
    inspect: playground,
  },
  "agent-runtime": {
    version: "0.4.0",
    names: ["createAgentRuntime"],
    inspect: runtime,
  },
  "agent-sandbox": {
    version: "0.4.0",
    names: ["authorizeAgentSandboxAction"],
    inspect: sandbox,
  },
  ai: {
    version: "0.15.3",
    names: ["generateAIWithTools", "streamAIWithTools"],
    inspect: tools,
  },
  "ai-gateway": {
    version: "0.7.0",
    names: ["createAIGateway"],
    methods: ["run"],
    inspect: gateway,
  },
};
function rule(pkg: string) {
  if (pkg.startsWith("@absolutejs/") && Object.hasOwn(rules, pkg.slice(12)))
    return rules[pkg.slice(12)];
}
// Keep installed diagnostics active alongside these version-specific checks.
export function hasProviderChecks(pkg: string, version?: string) {
  return (
    ["audit", "attest", "compliance", "compute", "consent"].some(
      (name) => pkg === "@absolutejs/" + name,
    ) && rule(pkg)?.version === version
  );
}
export function actionApis(pkg: string): [string, string[]][] {
  const row = rule(pkg);
  return row ? [[pkg, row.names]] : [];
}
function methodsFor(row: Rule, name: string) {
  return Array.isArray(row.methods) ? row.methods : (row.methods?.[name] ?? []);
}
export function actionMethods(pkg: string) {
  const row = rule(pkg);
  return (
    row?.names.flatMap((n) => methodsFor(row, n).map((m) => n + "." + m)) ?? []
  );
}
export function inspectAction(
  c: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  prod: boolean,
  version?: string,
) {
  const row = rule(pkg);
  if (
    !row ||
    row.version !== version ||
    c.from !== pkg ||
    !row.names.includes(c.name) ||
    (c.method && !methodsFor(row, c.name).includes(c.method))
  )
    return;
  const r = factoryReview(c, loc, pkg, prod, "agent-execution");
  row.inspect(r, c);
  return r.finish();
}
type Value = ReturnType<ImportedCall["literal"]>;
function stringField(r: Review, v: Value, key: string, pattern?: RegExp) {
  if (v === unknown) r.pending.add(key);
  else if (typeof v !== "string" || !v.trim() || (pattern && !pattern.test(v)))
    r.errors.add("Invalid " + key);
}
function callbacks(r: Review, key: string, names: string[]) {
  if (r.object(key)) for (const name of names) r.callback(key + "." + name);
}
function delegation(r: Review, c: ImportedCall) {
  if (!c.method) {
    callbacks(r, "store", ["get", "save", "listForAgent", "revokeTree"]);
    r.text("audience");
    r.callback("now", true);
    r.limit("maxDepth", 0);
    return;
  }
  const i = c.method === "delegate" ? 1 : 0;
  const read = (key: string) => c.argumentLiteral!(i, key);
  if (i) {
    stringField(r, c.argumentLiteral!(0), "parent delegation ID");
    if (c.receiverLiteral?.("maxDepth") === 0)
      r.errors.add("Delegation depth is zero");
  }
  for (const key of ["audience", "issuerAgentId", "subjectAgentId", "userId"])
    stringField(r, read(key), key);
  const audience = c.receiverLiteral?.("audience");
  if (
    typeof audience === "string" &&
    typeof read("audience") === "string" &&
    audience !== read("audience")
  )
    r.errors.add("Delegation audience mismatch");
  if (read("parentDelegationId") === unknown)
    r.pending.add("parentDelegationId");
  else if (read("parentDelegationId") !== absent)
    r.errors.add("Supply the parent only as the first argument of delegate");
  for (const key of ["scopes", "effects", "resourceTypes", "resourceIds"]) {
    if (key === "resourceIds" && read(key) === absent) continue;
    const items = c.argumentMembers?.(i, key, "list");
    if (!items && read(key) === unknown) r.pending.add(key);
    else if (!items || (!items.length && key !== "resourceIds"))
      r.errors.add("Supply a nonempty " + key + " list");
    for (const item of items ?? []) stringField(r, item.literal("$self"), key);
  }
  const expiry = read("expiresAt");
  if (expiry === unknown) r.pending.add("expiresAt");
  else if (
    typeof expiry !== "number" ||
    !Number.isSafeInteger(expiry) ||
    expiry <= 0
  )
    r.errors.add("Invalid expiry timestamp");
  if (read("spendLimit") !== absent) {
    const amount = read("spendLimit.amountMinor");
    if (amount === unknown) r.pending.add("spendLimit");
    else if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      r.errors.add("Invalid spend limit");
    stringField(r, read("spendLimit.currency"), "spend currency", /^[A-Z]{3}$/);
  }
}
function executor(r: Review) {
  callbacks(r, "store", ["get", "enqueue", "updateDispatch"]);
  if (r.get("store.durable") === unknown) r.pending.add("store.durable");
  else if (r.get("store.durable") !== true)
    r.errors.add("Use a durable effect store");
  r.callback("authorize");
  r.callback("now", true);
  r.limit("pollAfterMs");
}
function stack(r: Review, c: ImportedCall) {
  const rows = c.method
    ? c.receiverMembers?.("$self")
    : c.members?.("$self", "list");
  const name = r.get("$self");
  if (c.method) stringField(r, name, "component lookup");
  if (!rows) {
    r.pending.add("components");
    return;
  }
  const names = new Set<string>();
  for (const row of rows) {
    const key = row.literal("name");
    stringField(r, key, "component name");
    if (typeof key === "string") {
      if (names.has(key)) r.errors.add("Duplicate component name");
      names.add(key);
    }
    const result = row.returnedField?.("productionReady", "$self");
    if (
      typeof result === "string" ||
      typeof result === "number" ||
      result === null
    )
      r.errors.add("Return a boolean from productionReady");
  }
  if (
    c.method &&
    typeof name === "string" &&
    !names.has(name) &&
    !r.pending.size
  )
    r.errors.add("Unknown component lookup");
}
function playground(r: Review) {
  callbacks(r, "adapter", ["catalog", "plan", "execute"]);
  callbacks(r, "plans", ["save", "get"]);
  r.callback("authorize");
  r.callback("authorizeMutation");
  r.callback("now", true);
  r.limit("planTtlMs");
}
function runtime(r: Review) {
  r.limit("leaseMs");
  const lease = r.get("leaseMs");
  if (typeof lease === "number" && lease > 2147483647)
    r.errors.add("leaseMs exceeds the runtime timer limit");
  r.limit("maxStepsPerClaim");
  r.callback("now", true);
  r.callback("id", true);
  r.callback("driverSpend");
}
function safePath(path: string) {
  return (
    path.startsWith("/") &&
    !/[\\%?#\x00-\x1f\x7f]/.test(path) &&
    Buffer.byteLength(path) <= 4096 &&
    (path === "/" ||
      path
        .slice(1)
        .split("/")
        .every((x) => x && x !== "." && x !== ".."))
  );
}
function sandbox(r: Review, c: ImportedCall) {
  const action = (key: string) => c.argumentLiteral!(1, key);
  const valid = /^[^\x00-\x1f\x7f]{1,512}$/;
  stringField(r, action("requestId"), "requestId", valid);
  for (const [key, target] of [
    ["id", "capabilityId"],
    ["kind", "kind"],
  ] as const) {
    const a = r.get(key),
      b = action(target);
    stringField(r, a, key, valid);
    stringField(r, b, target, valid);
    if (typeof a === "string" && typeof b === "string" && a !== b)
      r.errors.add("Mismatched capability " + key);
  }
  const kind = r.get("kind");
  if (
    typeof kind === "string" &&
    !["http", "filesystem", "process"].includes(kind)
  )
    r.errors.add("Unknown capability kind");
  if (kind !== "http") return;
  const method = action("method"),
    url = action("url");
  stringField(r, method, "HTTP method", /^(GET|POST|HEAD|PUT|PATCH|DELETE)$/);
  stringField(r, url, "HTTP URL");
  if (
    (method === "GET" || method === "HEAD") &&
    action("body") !== absent &&
    action("body") !== unknown
  )
    r.errors.add("Omit the request body for GET or HEAD");
  if (typeof url !== "string") return;
  try {
    const u = new URL(url);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      url.length > 8192 ||
      !safePath(u.pathname) ||
      /[\\#\s]/.test(url) ||
      url.split("?")[0] !== u.origin + u.pathname
    )
      r.errors.add("Use a canonical HTTPS request URL");
    for (const key of ["origins", "methods", "pathPrefixes"]) {
      const list = c.members?.(key, "list")?.map((x) => x.literal("$self"));
      if ((!list && r.get(key) === unknown) || list?.includes(unknown)) {
        r.pending.add(key);
        continue;
      }
      if (
        !list?.some(
          (x) =>
            typeof x === "string" &&
            (key === "origins"
              ? x === u.origin
              : key === "methods"
                ? x === method
                : safePath(x) &&
                  (x === "/" ||
                    u.pathname === x ||
                    u.pathname.startsWith(x + "/"))),
        ) &&
        !(key === "methods" && method === unknown)
      )
        r.errors.add("Request outside capability " + key);
    }
  } catch {
    r.errors.add("Invalid sandbox URL");
  }
}
function tools(r: Review, c: ImportedCall) {
  r.text("model");
  r.limit("maxTurns");
  r.limit("maxTokens");
  r.limit("maxTokensCeiling");
  r.limit("maxRetries", 0);
  if (!r.object("tools")) return;
  const rows = c.members?.("tools", "registry");
  if (!rows) {
    r.pending.add("tool names");
    return;
  }
  const names = new Set(rows.map((x) => x.name));
  if (names.size !== rows.length) r.errors.add("Duplicate tool registration");
  if (names.has("") || rows.some((x) => !x.name?.trim()))
    r.errors.add("Name each tool");
  if (c.name !== "streamAIWithTools") return;
  function selected(v: Value) {
    if (v === unknown) r.pending.add("tool selection");
    else if (typeof v !== "string" || !names.has(v))
      r.errors.add("Select a registered tool");
  }
  const choice = r.get("toolChoice");
  if (c.objectLiteral?.("toolChoice")) selected(r.get("toolChoice.name"));
  else if (choice === unknown) r.pending.add("toolChoice");
  else if (
    choice !== absent &&
    choice !== "none" &&
    choice !== "auto" &&
    choice !== "required"
  )
    r.errors.add("Invalid tool choice");
  if (choice === "required" && !names.size)
    r.errors.add("Register a tool for required selection");
  for (const key of ["stopAfterTools", "stopAfterToolTurn"]) {
    if (r.get(key) === absent) continue;
    const list = c.members?.(key, "list");
    if (!list && r.get(key) === unknown) r.pending.add(key);
    else if (!list) r.errors.add("Supply a list for " + key);
    for (const item of list ?? []) selected(item.literal("$self"));
  }
}
function gateway(r: Review, c: ImportedCall) {
  if (c.method) {
    const expiry = r.get("expiresAt");
    if (expiry === unknown) r.pending.add("expiresAt");
    else if (
      typeof expiry !== "number" ||
      !Number.isSafeInteger(expiry) ||
      expiry <= Date.now() + 60_000
    )
      r.errors.add("Grant must remain valid for more than 60 seconds");
    return;
  }
  for (const key of [
    "price.version",
    "price.approvedBy",
    "price.termsId",
    "price.organization",
    "price.project",
  ])
    stringField(r, r.get(key), key, /^[a-zA-Z0-9_.:-]{1,128}$/);
  stringField(r, r.get("apiKey"), "provider key format", /^[!-~]{1,512}$/);
}
