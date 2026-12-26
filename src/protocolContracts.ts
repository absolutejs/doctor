import type { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceMember,
} from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
export const protocolContracts = {
  a2a: {
    version: "0.6.0",
    names: ["createA2aClient"],
    methods: ["getTask", "cancelTask"],
    inspect: a2a,
  },
  "agent-reputation": {
    version: "0.5.0",
    names: ["createAgentReputation", "validateAssessment"],
    inspect: reputation,
  },
  "agents-mcp": {
    version: "0.3.0",
    names: ["parseRegistryIndex", "parsePackageRegistryIndex"],
    inspect: registries,
  },
  mcp: {
    version: "0.38.0",
    names: ["createMcpClient", "budgetedMcpTool"],
    methods: { createMcpClient: ["callTool", "callToolAsTask"] },
    inspect: mcp,
  },
  policy: {
    version: "0.6.0",
    names: ["validateCoazTool", "createCoazRequest", "createAarpClient"],
    methods: { createAarpClient: ["submit", "status"] },
    inspect: policy,
  },
  webmcp: {
    version: "0.5.0",
    names: ["createWebMcpEffectCatalog", "validateWebMcpTool"],
    methods: { createWebMcpEffectCatalog: ["check"] },
    inspect: web,
  },
};
function text(r: Review, key: string, v: Value) {
  if (v === unknown) r.pending.add(key);
  else if (typeof v !== "string" || !v.trim())
    r.errors.add("Provide nonblank " + key);
}
function range(
  r: Review,
  key: string,
  v: Value,
  min: number,
  max: number,
  integer = false,
) {
  if (v === unknown) r.pending.add(key);
  else if (
    typeof v !== "number" ||
    !Number.isFinite(v) ||
    v < min ||
    v > max ||
    (integer && !Number.isSafeInteger(v))
  )
    r.errors.add("Invalid range for " + key);
}
function timeout(r: Review) {
  if (r.get("timeoutMs") !== absent)
    range(r, "timeoutMs", r.get("timeoutMs"), 1, 2147483647, true);
}
function https(r: Review, key: string, v: Value, exact = false) {
  if (v === unknown) {
    r.pending.add(key);
    return;
  }
  const url = typeof v === "string" ? URL.parse(v) : null;
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (exact && url.origin !== v)
  ) {
    r.errors.add(
      "Use a credential-free HTTPS " +
        (exact ? "origin" : "URL") +
        " for " +
        key,
    );
    return;
  }
  return url.origin;
}
function list(
  r: Review,
  key: string,
  v: Value,
  items: SourceMember[] | undefined,
  nonempty = false,
) {
  if (!items && v === unknown) r.pending.add(key);
  else if (!items || (nonempty && !items.length))
    r.errors.add(
      "Provide " + (nonempty ? "a nonempty list" : "a list") + " for " + key,
    );
  return items;
}
// A2A uses the first matching JSON-RPC interface, even if a later one would work.
function selectedTenant(
  interfaces: SourceMember[] | undefined,
  version: Value,
): Value {
  if (!interfaces || version === unknown) return unknown;
  for (const entry of interfaces) {
    const binding = entry.literal("protocolBinding"),
      v = entry.literal("protocolVersion");
    if (
      (binding !== unknown && binding !== "JSONRPC") ||
      (v !== unknown && v !== (version === absent ? "1.0" : version))
    )
      continue;
    if (binding === unknown || v === unknown) return unknown;
    return entry.literal("tenant");
  }
  return unknown;
}
function a2a(r: Review, c: ImportedCall) {
  if (c.method) {
    r.text("id");
    if (c.method === "getTask") r.limit("historyLength", 0);
    const tenant = r.get("tenant"),
      scope = c.receiverLiteral?.("scope.tenantId");
    if (tenant === absent) return;
    r.text("tenant");
    if (scope === unknown) {
      r.pending.add("client tenant");
      return;
    }
    if (typeof tenant === "string" && tenant !== scope) {
      const pinned = selectedTenant(
        c.receiverMembers?.("agentCard.supportedInterfaces"),
        c.receiverLiteral!("protocolVersion"),
      );
      if (pinned === unknown) r.pending.add("selected interface tenant");
      else if (pinned === scope)
        r.warnings.add("The selected A2A interface overrides the task tenant");
      else r.errors.add("Task tenant differs from client scope");
    }
    return;
  }
  timeout(r);
  for (const key of ["scope.tenantId", "scope.callerId"]) {
    const v = r.get(key);
    r.text(key);
    if (typeof v === "string" && (v.length > 512 || v.includes("\0")))
      r.errors.add("Invalid " + key);
  }
  const selected = selectedTenant(
    c.members?.("agentCard.supportedInterfaces", "list"),
    r.get("protocolVersion"),
  );
  const tenant = r.get("scope.tenantId");
  if (selected === unknown || tenant === unknown)
    r.pending.add("interface tenant");
  else if (selected !== absent && selected !== tenant)
    r.errors.add("Selected A2A interface tenant differs from client scope");
}
function timestamp(r: Review, key: string, v: Value, past = false) {
  if (v === unknown) r.pending.add(key);
  else if (
    typeof v !== "string" ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v).toISOString() !== v ||
    (past && Date.parse(v) > Date.now())
  )
    r.errors.add("Invalid UTC timestamp for " + key);
}
function reputation(r: Review, c: ImportedCall) {
  const id = (v: Value, key: string) => {
    text(r, key, v);
    if (
      typeof v === "string" &&
      (v.trim() !== v ||
        v.length > 256 ||
        !v.isWellFormed() ||
        /[\x00-\x1f]/.test(v))
    )
      r.errors.add("Invalid " + key);
  };
  id(r.get("tenantId"), "tenantId");
  if (c.name === "createAgentReputation") {
    r.callback("now", true);
    if (r.get("priorStrength") !== absent)
      range(r, "priorStrength", r.get("priorStrength"), 0.1, 1000000);
    if (r.get("issuerWeights") !== absent && r.object("issuerWeights")) {
      const weights = c.members?.("issuerWeights", "registry");
      if (!weights) r.pending.add("issuerWeights");
      for (const weight of weights ?? []) {
        id(weight.name ?? absent, "issuer identifier");
        range(r, "issuer weight", weight.literal("$self"), 0, 1);
      }
    }
    return;
  }
  for (const key of ["subject", "version", "scope", "descriptorDigest"])
    id(r.get(key), key);
  const digest = r.get("descriptorDigest");
  if (typeof digest === "string" && !/^sha256:[a-f0-9]{64}$/.test(digest))
    r.errors.add("Invalid descriptor digest format");
  timestamp(r, "generatedAt", r.get("generatedAt"));
  for (const key of ["score", "confidence", "negativeWeight", "positiveWeight"])
    range(
      r,
      key,
      r.get(key),
      0,
      key === "score" ? 100 : key === "confidence" ? 1 : Number.MAX_VALUE,
    );
  let previous = 0;
  for (const key of ["issuerCount", "evidenceCount", "observations"]) {
    const value = r.get(key);
    range(r, key, value, 0, Number.MAX_SAFE_INTEGER, true);
    if (typeof value === "number") {
      if (value < previous)
        r.errors.add(
          "Issuer count must not exceed evidence count, and evidence count must not exceed observations",
        );
      previous = value;
    }
  }
}
function registries(r: Review, c: ImportedCall) {
  const agents = c.name === "parseRegistryIndex",
    key = agents ? "agents" : "packages";
  const generation = r.get("generatedAt");
  if (agents) {
    const schema = r.get("schema");
    if (schema === unknown) r.pending.add("schema");
    else if (
      schema !==
      "https://absolutejs.github.io/agents/schemas/agent-registry-index/v2.json"
    )
      r.errors.add("Use the agent registry v2 schema");
    timestamp(r, "generatedAt", generation, true);
  } else {
    r.text("schema");
    r.text("generatedAt");
  }
  const rows = list(r, key, r.get(key), c.members?.(key, "list"));
  const count = r.get("count");
  range(r, "count", count, 0, Number.MAX_SAFE_INTEGER, true);
  if (rows && typeof count === "number" && rows.length !== count)
    r.errors.add("Registry count differs from entries");
  const seen = new Set<string>();
  for (const row of rows ?? []) {
    const prefix = agents ? "agent." : "";
    for (const field of ["name", "description", "version"])
      text(r, field, row.literal(prefix + field));
    if (!agents) {
      text(r, "category", row.literal("category"));
      const name = row.literal("name");
      if (typeof name === "string" && !name.startsWith("@absolutejs/"))
        r.errors.add("Package outside @absolutejs");
      for (const k of ["npm", "repository"]) https(r, k, row.literal(k));
      if (row.literal("standards") !== absent)
        for (const entry of list(
          r,
          "standards",
          row.literal("standards"),
          row.items?.("standards"),
        ) ?? []) {
          const v = entry.literal("$self");
          if (v === unknown) r.pending.add("standard");
          else if (typeof v !== "string")
            r.errors.add("Use string standard names");
        }
      continue;
    }
    const kind = row.literal("verification.kind"),
      at = row.literal("verification.checkedAt");
    if (
      kind === unknown ||
      at === unknown ||
      row.literal("verified") === unknown
    )
      r.pending.add("snapshot evidence");
    if (
      (kind !== unknown && kind !== "snapshot") ||
      (at !== unknown && generation !== unknown && at !== generation) ||
      (row.literal("verified") !== absent &&
        row.literal("verified") !== unknown)
    )
      r.errors.add("Use snapshot evidence from the registry generation time");
    list(
      r,
      "signatures",
      row.literal("signatures"),
      row.items?.("signatures"),
      true,
    );
    const id = row.literal("agent.id");
    https(r, "agent identity", id);
    https(r, "agent URL", row.literal("agent.url"));
    if (typeof id === "string") {
      if (seen.has(id)) r.errors.add("Duplicate agent identity");
      seen.add(id);
    }
    for (const k of ["agent.interfaces", "agent.capabilities"]) {
      for (const item of list(r, k, row.literal(k), row.items?.(k), true) ??
        []) {
        if (k === "agent.interfaces") {
          text(r, "interface type", item.literal("type"));
          https(r, "interface URL", item.literal("url"));
        } else {
          text(r, "capability ID", item.literal("id"));
          if (item.literal("effects") !== absent)
            for (const effect of list(
              r,
              "effects",
              item.literal("effects"),
              item.items?.("effects"),
            ) ?? []) {
              const value = effect.literal("$self");
              if (value === unknown) r.pending.add("effect");
              else if (typeof value !== "string")
                r.errors.add("Use string effects");
            }
        }
      }
    }
  }
}
function mcp(r: Review, c: ImportedCall) {
  if (c.name === "budgetedMcpTool") {
    r.callback("execute");
    r.callback("resolveBudget", true);
    const policy = r.get("budgetPolicy");
    if (policy === unknown) r.pending.add("budgetPolicy");
    else if (
      policy !== absent &&
      policy !== "automatic" &&
      policy !== "explicit"
    )
      r.errors.add("Use automatic or explicit budgeting");
    if (r.object("tool")) {
      r.callback("tool.handler");
      for (const key of ["tool.authorization", "tool.commerce", "tool.coaz"]) {
        const v = r.get(key);
        if (v === unknown && !c.objectLiteral?.(key)) r.pending.add(key);
        else if (v !== absent && v)
          r.errors.add(
            "Preserve tool authorization and commerce outside the budget wrapper",
          );
      }
      if (r.get("tool.taskSupport") === unknown) r.pending.add("taskSupport");
      if (r.get("tool.taskSupport") === "required")
        r.errors.add("Do not wrap a required deferred task");
    }
    return;
  }
  if (!c.method) {
    timeout(r);
    r.text("url");
    const decision = c.members?.("authorizeTool", "returned");
    if (decision) {
      const field = (key: string) =>
        decision.findLast((row) => row.name === key);
      const mode = field("execution")?.literal("$self");
      if (mode === unknown) r.pending.add("execution mode");
      else if (mode === "side-effect") {
        const ledger = field("ledger"),
          durable = ledger?.literal("durable"),
          expires = field("approval")?.literal("expiresAt");
        if (durable === unknown || expires === unknown)
          r.pending.add("approval or ledger");
        if (durable !== true && durable !== unknown)
          r.errors.add("Require a durable MCP tool ledger");
        if (ledger?.object("$self")) {
          const execute = ledger.callback("execute");
          if (execute === unknown) r.pending.add("ledger.execute");
          else if (execute !== true) r.errors.add("Provide ledger.execute");
        }
        if (
          expires !== unknown &&
          (typeof expires !== "number" ||
            !Number.isSafeInteger(expires) ||
            expires <= Date.now())
        )
          r.errors.add("Provide an unexpired tool approval");
      } else if (mode !== "read-only")
        r.errors.add("Return an MCP tool execution policy");
    } else if (c.callback?.("authorizeTool") === true) {
      if (c.returnLiteral?.("authorizeTool") !== unknown)
        r.errors.add("Return an MCP tool policy object");
      else r.pending.add("tool execution policy");
    }
    return;
  }
  text(r, "tool name", r.get("$self"));
  const auth = c.receiverCallback?.("authorizeTool");
  if (auth === unknown) r.pending.add("authorizeTool");
  else if (auth !== true)
    r.errors.add("Configure authorizeTool before calling tools");
  const args = c.argumentLiteral!(1);
  if (c.method === "callToolAsTask") {
    const ttl = c.argumentLiteral!(2, "ttl");
    if (ttl !== absent)
      range(r, "task ttl", ttl, 0, Number.MAX_SAFE_INTEGER, true);
  }
  if (args !== absent) {
    if (
      args !== unknown ||
      c.argumentMembers?.(1, "$self", "list") ||
      c.argumentCallback?.(1) === true
    )
      r.errors.add("Pass tool arguments as an object");
    else if (!c.argumentMembers?.(1, "$self", "registry"))
      r.pending.add("tool arguments");
  }
}
function policy(r: Review, c: ImportedCall) {
  if (c.name === "createAarpClient") {
    if (!c.method) {
      const origins = list(
        r,
        "trustedOrigins",
        r.get("trustedOrigins"),
        c.members?.("trustedOrigins", "list"),
        true,
      );
      for (const origin of origins ?? [])
        https(r, "trustedOrigins", origin.literal("$self"), true);
      timeout(r);
      r.limit("maxResponseBytes");
      r.callback("fetch", true);
      return;
    }
    const key = c.method === "submit" ? "endpoint" : "status_endpoint";
    const endpoint = https(r, key, r.get(key));
    const allowed = c
      .receiverMembers?.("trustedOrigins")
      ?.map((x) => x.literal("$self"));
    if (!allowed || allowed.includes(unknown)) r.pending.add("trustedOrigins");
    else if (endpoint && !allowed.includes(endpoint))
      r.errors.add("AARP endpoint is outside trustedOrigins");
    if (c.method === "submit")
      text(r, "idempotency key", c.argumentLiteral!(2));
    return;
  }
  const request = c.name === "createCoazRequest";
  if (request) {
    r.callback("verifyToken");
    r.callback("evaluate");
    if (r.prod && c.returnLiteral?.("verifyToken") === true)
      r.errors.add("Verify the token before evaluating claims");
  }
  const prefix = request ? "tool." : "",
    coaz = r.get(prefix + "coaz");
  if (coaz === unknown) r.pending.add("coaz");
  else if (coaz !== true) r.errors.add("Declare COAZ compatibility");
  const lengths: number[] = [];
  for (const field of ["subject", "resource", "context", "action"]) {
    const key = prefix + "inputSchema.x-coaz-mapping." + field;
    if (field === "action" && r.get(key) === absent) continue;
    const entries = list(r, field, r.get(key), c.members?.(key, "list"), true);
    if (!entries) continue;
    lengths.push(entries.length);
    for (const item of entries) {
      const expressions = item.entries?.("$self");
      if (!expressions) {
        if (item.literal("$self") !== unknown || item.items?.("$self"))
          r.errors.add("Use COAZ mapping objects");
        else r.pending.add("mapping expressions");
      }
      for (const expression of expressions ?? [])
        text(r, "COAZ expression", expression.literal("$self"));
    }
  }
  if (new Set(lengths.filter((n) => n !== 1)).size > 1)
    r.errors.add(
      "Use one mapping or the same number of mappings for each entity",
    );
}
function web(r: Review, c: ImportedCall) {
  if (c.name === "validateWebMcpTool") {
    const name = r.get("name"),
      description = r.get("description"),
      cap = c.argumentLiteral!(1, "maxDescriptionLength");
    r.text("name");
    r.text("description");
    r.callback("execute");
    r.object("inputSchema");
    if (r.get("outputSchema") !== absent) r.object("outputSchema");
    if (typeof name === "string" && !/^[A-Za-z0-9_.-]{1,128}$/.test(name))
      r.errors.add("Invalid WebMCP tool name");
    if (cap !== absent)
      range(r, "maxDescriptionLength", cap, 1, Number.MAX_SAFE_INTEGER, true);
    if (
      typeof description === "string" &&
      description.length >
        (cap === absent ? 4096 : typeof cap === "number" ? cap : Infinity)
    )
      r.errors.add("Tool description exceeds its limit");
    return;
  }
  const rows = c.method
    ? c.receiverMembers?.("$self")
    : list(r, "actions", r.get("$self"), c.members?.("$self", "list"));
  if (c.method) r.text("name");
  if (!rows) {
    r.pending.add("catalog");
    return;
  }
  const names = new Set<string>();
  let opaque = false;
  const hint = r.get("annotations.readOnlyHint");
  if (c.method && hint === unknown) r.pending.add("readOnlyHint");
  else if (c.method && hint !== absent && typeof hint !== "boolean")
    r.errors.add("Use a boolean readOnlyHint");
  for (const action of rows) {
    const name = action.literal("transportName"),
      risk = action.literal("risk");
    text(r, "transport name", name);
    text(r, "risk", risk);
    if (name === unknown) opaque = true;
    if (typeof name === "string") {
      if (names.has(name)) r.errors.add("Duplicate catalog transport name");
      names.add(name);
    }
    const effects = list(
      r,
      "effects",
      action.literal("authorization.effects"),
      action.items?.("authorization.effects"),
      true,
    );
    for (const item of effects ?? [])
      text(r, "catalog effect", item.literal("$self"));
    if (
      c.method &&
      name === r.get("name") &&
      hint === true &&
      ((risk !== unknown && risk !== "R0") ||
        (effects &&
          (effects.length !== 1 ||
            (effects[0]!.literal("$self") !== unknown &&
              effects[0]!.literal("$self") !== "read"))))
    )
      r.errors.add("Read-only hints require R0 with only the read effect");
  }
  const target = r.get("name");
  if (c.method && !opaque && typeof target === "string" && !names.has(target))
    r.errors.add("Tool absent from the effect catalog");
}
