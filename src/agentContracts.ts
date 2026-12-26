import { conformanceSuites } from "@absolutejs/agent-conformance";
import type { factoryReview } from "./factoryReview.js";
import { unknown, absent, type ImportedCall } from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;

function text(r: Review, key: string, value: Value, strict = false) {
  if (value === unknown) r.pending.add(key);
  else if (
    typeof value !== "string" ||
    !value.trim() ||
    (strict &&
      (value.length > 512 ||
        /[\x00-\x1f\x7f]/.test(value) ||
        !value.isWellFormed()))
  )
    r.errors.add("Invalid " + key);
}
function bound(r: Review, key: string, value: Value, max: number, min = 1) {
  if (value === unknown) r.pending.add(key);
  else if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    r.errors.add("Invalid " + key + " range");
}
function choice(r: Review, key: string, v: Value, values: string[]) {
  if (v === unknown) r.pending.add(key);
  else if (typeof v !== "string" || !values.includes(v))
    r.errors.add("Unsupported " + key);
}
function instant(r: Review, key: string) {
  const value = r.get(key);
  if (value === unknown) r.pending.add(key);
  else if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 19) !== value.slice(0, 19)
  )
    r.errors.add("Use a valid UTC timestamp for " + key);
}
export function memory(r: Review, c: ImportedCall) {
  if (!c.method) {
    r.callback("now", true);
    r.text("epoch");
    if (r.get("mode") === "live" && c.objectLiteral?.("store")) {
      const durable = r.get("store.durable");
      if (durable === unknown) r.pending.add("store.durable");
      else if (durable !== true)
        r.errors.add("Live memory requires durable storage");
    }
    return;
  }
  const write = c.method === "put";
  const field = (key: string) =>
    write
      ? r.get(key)
      : c.argumentLiteral!(key.startsWith("actor.") ? 0 : 1, key.split(".")[1]);
  for (const id of ["tenantId", "userId", "agentId", "runId"]) {
    const actor = field("actor." + id),
      scope = field("scope." + id);
    if (id !== "runId" || actor !== absent) text(r, "actor." + id, actor, true);
    if (id === "tenantId" || scope !== absent)
      text(r, "scope." + id, scope, true);
    if (typeof scope === "string" && actor !== unknown && scope !== actor)
      r.errors.add("Memory scope differs from actor " + id);
    if (
      (id === "userId" || id === "agentId") &&
      scope === absent &&
      c.receiverLiteral?.("authorizeShared") === absent
    )
      r.errors.add("Shared memory needs authorizeShared");
  }
  const namespace = field("scope.namespace");
  text(r, "scope.namespace", namespace, true);
  if (namespace === "*")
    r.errors.add("Reserve wildcard namespace for administration");
  text(r, "key", write ? r.get("key") : c.argumentLiteral!(2), true);
  if (!write) return;
  const request = r.get("requestId"),
    epoch = c.receiverLiteral?.("epoch");
  text(r, "requestId", request, true);
  if (
    typeof epoch === "string" &&
    typeof request === "string" &&
    (!request.startsWith(epoch + ":") || request.length <= epoch.length + 1)
  )
    r.errors.add("Use the configured request epoch and a nonempty suffix");
  const version = r.get("expectedVersion"),
    id = r.get("expectedId");
  if (
    version !== unknown &&
    id !== unknown &&
    (version === absent) !== (id === absent)
  )
    r.errors.add("Pair expectedVersion with expectedId");
  if (version !== absent) bound(r, "expectedVersion", version, 2147483645);
  if (id !== absent) text(r, "expectedId", id, true);
  if (r.get("sensitivity") !== absent)
    choice(r, "sensitivity", r.get("sensitivity"), [
      "internal",
      "public",
      "personal",
      "secret",
    ]);
  for (const k of ["source", "digest"])
    text(r, "provenance." + k, r.get("provenance." + k), true);
  choice(r, "source type", r.get("provenance.sourceType"), [
    "user",
    "agent",
    "tool",
    "web",
    "file",
    "memory",
    "system",
  ]);
  instant(r, "provenance.retrievedAt");
  if (
    r.get("expiresAt") !== absent ||
    typeof c.receiverLiteral?.("maxTtlMs") === "number"
  )
    instant(r, "expiresAt");
}
export function inbox(r: Review, c: ImportedCall) {
  const ingest = c.argumentCallback?.(0);
  if (ingest === unknown) r.pending.add("ingest");
  else if (ingest !== true) r.errors.add("Provide an ingest callback");
  const get = (key: string) => c.argumentLiteral!(1, key);
  text(r, "source", get("source"), true);
  for (const key of ["maxBodyBytes", "timeoutMs"])
    if (get(key) !== absent)
      bound(r, key, get(key), key === "timeoutMs" ? 60000 : 1048576);
  for (const key of ["eventIdHeader", "kindHeader"]) {
    const header = get(key);
    if (header === unknown) r.pending.add(key);
    else if (
      header !== absent &&
      (typeof header !== "string" ||
        !/^[!#$%&'*+.^_`|~0-9a-z-]+$/i.test(header))
    )
      r.errors.add("Invalid " + key);
  }
}
function endpoint(
  r: Review,
  key: string,
  origin = false,
  local: Value = false,
) {
  const value = r.get(key);
  if (value === unknown) {
    r.pending.add(key);
    return;
  }
  if (typeof value === "string" && value.trim() === value)
    try {
      const url = new URL(value);
      if (!url.username && !url.password && (!origin || url.origin === value)) {
        if (url.protocol === "https:") return;
        if (
          url.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(url.hostname)
        ) {
          if (local === true) return;
          if (local === unknown) {
            r.pending.add("allowInsecureLocalhost");
            return;
          }
        }
      }
    } catch {}
  r.errors.add(
    "Use a credential-free HTTPS " +
      (origin ? "origin" : "URL") +
      " for " +
      key,
  );
}
export function discovery(r: Review, c: ImportedCall) {
  endpoint(r, "registryUrl");
  endpoint(r, "document.document.id");
  const signatures = c.members?.("document.signatures", "list");
  if (!signatures && r.get("document.signatures") === unknown)
    r.pending.add("signatures");
  else if (!signatures?.length)
    r.errors.add("Provide a signed discovery envelope");
  for (const signature of signatures ?? [])
    for (const key of ["algorithm", "keyId", "createdAt", "digest", "value"])
      text(r, "signature " + key, signature.literal(key));
}
export function exchangeRequest(r: Review, c: ImportedCall) {
  const option = (key: string) => c.argumentLiteral!(1, key);
  for (const key of [
    "requester.authority",
    "recipient.authority",
    "resource.origin",
  ])
    endpoint(r, key, true, option("allowInsecureLocalhost"));
  for (const key of [
    "requester.agentId",
    "requester.subject",
    "recipient.agentId",
    "recipient.subject",
    "purpose",
    "secretKind",
    "resource.accountRef",
    "resource.operation",
    "resource.provider",
  ])
    r.text(key);
  if (r.get("idempotencyKey") !== absent) r.text("idempotencyKey");
  const approval = r.get("assurance.approval"),
    credential = r.get("assurance.credential"),
    execution = r.get("assurance.execution"),
    mandate = r.get("mandateId");
  choice(r, "approval", approval, [
    "policy",
    "standing-mandate",
    "webauthn-verifier-bound",
  ]);
  if (approval !== unknown) {
    const standing = approval === "standing-mandate",
      policy = approval === "policy";
    choice(
      r,
      "credential",
      credential,
      standing
        ? ["token-confined-broker"]
        : [
            "origin-bound",
            "sender-constrained",
            policy ? "bearer" : "token-confined-broker",
          ],
    );
    choice(
      r,
      "execution",
      execution,
      policy ? ["general", "purpose-bound"] : ["purpose-bound"],
    );
    if (standing) r.text("mandateId");
    else if (mandate === unknown) r.pending.add("mandateId");
    else if (mandate !== absent)
      r.errors.add("Only standing mandates accept mandateId");
  }
  const keys = c.members?.("assurance", "registry");
  if (
    keys?.some(
      (x) => !["approval", "credential", "execution"].includes(x.name!),
    )
  )
    r.errors.add("Unexpected assurance field");
  const now = option("now"),
    ttl = option("maxTtlMs"),
    expiry = r.get("expiresAt");
  bound(r, "now", now, Number.MAX_SAFE_INTEGER, 0);
  bound(r, "maxTtlMs", ttl, Number.MAX_SAFE_INTEGER);
  bound(r, "expiresAt", expiry, Number.MAX_SAFE_INTEGER);
  if (
    typeof now === "number" &&
    typeof expiry === "number" &&
    (expiry <= now || (typeof ttl === "number" && expiry > now + ttl))
  )
    r.errors.add("Exchange expiration outside allowed lifetime");
  const mode = r.get("processingMode");
  if (c.name === "validateAgentExchangeRequest") {
    for (const key of ["actionId", "exchangeId", "nonce"]) r.text(key);
    bound(r, "maximumUses", r.get("maximumUses"), 1);
    choice(r, "processingMode", mode, ["tool-confined"]);
    bound(
      r,
      "createdAt",
      r.get("createdAt"),
      typeof now === "number" ? now : Number.MAX_SAFE_INTEGER,
      0,
    );
  } else {
    const allowed = c
      .argumentMembers?.(1, "allowedProcessingModes", "list")
      ?.map((m) => m.literal("$self"));
    if (
      mode === unknown ||
      allowed?.includes(unknown) ||
      (!allowed && option("allowedProcessingModes") === unknown)
    )
      r.pending.add("processing modes");
    else if (!allowed?.includes(mode === absent ? "tool-confined" : mode))
      r.errors.add("Processing mode is outside the allowlist");
  }
}
export function trust(r: Review, c: ImportedCall) {
  const values = c.members?.("values", "list");
  if (!values) r.pending.add("context values");
  for (const prefix of ["instructionPolicy", "dataPolicy"]) {
    if (r.get(prefix) === absent) continue;
    for (const [key, options] of Object.entries({
      allowedPurposes: [
        "instruction",
        "data",
        "tool-output",
        "memory",
        "credential",
      ],
      allowedAuthorities: [
        "system",
        "developer",
        "user",
        "delegated",
        "tool",
        "external",
        "model",
      ],
      deniedTaints: [
        "external",
        "user-controlled",
        "model-generated",
        "unverified",
        "personal",
        "secret",
        "financial",
        "executable",
        "prompt-injection-suspected",
      ],
    })) {
      const path = prefix + "." + key;
      if (key !== "allowedPurposes" && r.get(path) === absent) continue;
      const entries = c.members?.(path, "list");
      if (!entries && r.get(path) === unknown) r.pending.add(path);
      else if (!entries) r.errors.add("Use an array for " + path);
      for (const entry of entries ?? [])
        choice(r, path, entry.literal("$self"), options);
    }
  }
  for (const value of values ?? []) {
    const purpose = value.literal("purpose");
    if (purpose === unknown) {
      r.pending.add("purpose");
      continue;
    }
    const taints = value.list?.("taints");
    if (
      (!taints && value.literal("taints") === unknown) ||
      taints?.includes(unknown)
    )
      r.pending.add("context taints");
    else if (!taints) r.errors.add("Provide context taints");
    if (purpose === "credential" || taints?.includes("secret"))
      r.errors.add("Keep credentials and secret content out of context");
    const prefix =
      purpose === "instruction" ? "instructionPolicy" : "dataPolicy";
    if (
      purpose === "instruction" ||
      (r.get("dataPolicy") !== absent && c.objectLiteral?.("dataPolicy"))
    ) {
      const proof = value.literal("provenance.proof");
      if (proof === absent || proof === null)
        r.errors.add("Provide proof for guarded content");
      text(r, "provenance digest", value.literal("provenance.digest"));
      for (const [key, field] of [
        ["allowedPurposes", "purpose"],
        ["allowedAuthorities", "authority"],
      ] as const) {
        const allowed = c
          .members?.(prefix + "." + key, "list")
          ?.map((item) => item.literal("$self"));
        const supplied = value.literal(field);
        if (
          allowed &&
          !allowed.includes(unknown) &&
          supplied !== unknown &&
          !allowed.includes(supplied)
        )
          r.errors.add("Context " + field + " is outside " + prefix);
      }
      const denied = c.members?.(prefix + ".deniedTaints", "list");
      if (
        denied?.some(
          (item) =>
            typeof item.literal("$self") === "string" &&
            taints?.includes(item.literal("$self")),
        )
      )
        r.errors.add("Context taint denied by " + prefix);
    }
    if (purpose !== "instruction") continue;
    choice(r, "instruction authority", value.literal("authority"), [
      "system",
      "developer",
      "user",
      "delegated",
    ]);
    choice(r, "instruction source", value.literal("provenance.sourceType"), [
      "system",
      "user",
    ]);
    for (const key of ["transformations", "provenance.parentDigests"])
      if (value.items?.(key)?.length)
        r.errors.add("Derived content cannot supply instructions");
    for (const taint of taints ?? []) {
      if (taint === unknown) r.pending.add("instruction taints");
      else if (
        typeof taint === "string" &&
        [
          "external",
          "model-generated",
          "unverified",
          "prompt-injection-suspected",
          "executable",
          "secret",
        ].includes(taint)
      )
        r.errors.add("Disallowed instruction taint");
    }
  }
}
export function reports(r: Review, c: ImportedCall) {
  const profile = c.argumentLiteral!(1);
  if (profile !== absent)
    choice(r, "profile", profile, ["selected", "execution-adapter"]);
  const rows = c.members?.("$self", "list");
  if (!rows) {
    r.pending.add("reports");
    return;
  }
  const seen = new Set<string>();
  for (const row of rows) {
    const suite = row.literal("suite");
    bound(r, "observedAt", row.literal("observedAt"), Date.now(), 0);
    if (suite === unknown) {
      r.pending.add("suite");
      continue;
    }
    if (
      typeof suite !== "string" ||
      !Object.hasOwn(conformanceSuites, suite) ||
      seen.has(suite)
    ) {
      r.errors.add("Unknown or repeated conformance suite");
      continue;
    }
    seen.add(suite);
    const required = conformanceSuites[suite]!,
      items = row.items?.("results");
    if (!items) {
      if (row.literal("results") === unknown) r.pending.add("results");
      else r.errors.add("Provide scenario results");
      continue;
    }
    if (items.length !== required.length)
      r.errors.add("Incomplete conformance suite");
    const names = new Set<string>();
    let passed = 0,
      failed = 0;
    for (const item of items) {
      const name = item.literal("name"),
        ok = item.literal("passed"),
        error = item.literal("error");
      if (name === unknown) r.pending.add("scenario");
      else if (
        typeof name !== "string" ||
        !required.includes(name) ||
        names.has(name)
      )
        r.errors.add("Unknown or duplicate scenario");
      else names.add(name);
      if (ok === unknown) r.pending.add("scenario outcome");
      else if (ok === true) passed++;
      else if (ok === false) failed++;
      else r.errors.add("Use boolean scenario outcomes");
      if (error === unknown) r.pending.add("scenario error");
      else if (error !== absent && (ok === true || typeof error !== "string"))
        r.errors.add("Invalid scenario error");
    }
    for (const [key, count] of [
      ["passed", passed],
      ["failed", failed],
    ] as const)
      bound(
        r,
        key,
        row.literal(key),
        items.length - (key === "passed" ? failed : passed),
        count,
      );
  }
}
