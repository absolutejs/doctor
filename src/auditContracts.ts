import type { factoryReview } from "./factoryReview.js";
import { absent, unknown, type ImportedCall } from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;

export const auditContracts = {
  artifacts: {
    version: "0.9.0",
    names: [
      "managedArtifacts",
      "createArtifactGeneratorRegistry",
      "createArtifactService",
      "createArtifactTools",
      "createMemoryArtifactAssetStore",
      "createMemoryArtifactStore",
    ],
    inspect: artifacts,
  },
  attest: {
    version: "0.3.1",
    names: [
      "defineGithubWorkflowIdentity",
      "githubCertificateIdentity",
      "createBlobSigningCommands",
      "createBlobVerificationCommand",
      "createImagePublicationCommands",
      "createImageVerificationCommands",
      "createSlsaProvenancePredicate",
    ],
    inspect: attest,
  },
  audit: {
    version: "0.3.1",
    names: [
      "createAudit",
      "memorySink",
      "consoleSink",
      "bestEffort",
      "auditSinkDelivery",
    ],
    methods: { createAudit: ["append"], memorySink: ["append", "list"] },
    inspect: audit,
  },
  "audit-postgres": {
    version: "0.4.0",
    names: [
      "createPostgresAuditSink",
      "createDrizzleAuditSink",
      "createBunSqlDrizzleAuditSink",
      "auditPostgresMigrationPlan",
      "getAuditPostgresSchemaSql",
    ],
    methods: {
      createPostgresAuditSink: ["list"],
      createDrizzleAuditSink: ["list"],
      createBunSqlDrizzleAuditSink: ["list"],
    },
    inspect: postgres,
  },
  "audit-s3": {
    version: "0.2.0",
    names: ["createS3AuditSink", "auditObjectKey"],
    methods: { createS3AuditSink: ["append", "resolve"] },
    inspect: s3,
  },
};
// These two providers run independently of Doctor's additional source checks.
export function auditProvider(name: string, version?: string) {
  return (
    (name === "@absolutejs/audit" &&
      version === auditContracts.audit.version) ||
    (name === "@absolutejs/attest" && version === auditContracts.attest.version)
  );
}
function check(
  r: Review,
  key: string,
  valid: (v: Value) => boolean,
  problem: string,
  optional = false,
) {
  const v = r.get(key);
  if (optional && v === absent) return;
  if (v === unknown && !r.structured(key)) {
    r.pending.add(key);
    return;
  }
  if (!valid(v)) r.errors.add(problem + " for " + key);
}
const text = (v: Value) =>
  typeof v === "string" && !!v.trim() && !v.includes("\0");
function identity(r: Review, key: string) {
  check(r, key, text, "Supply nonblank text without NUL");
}
function bound(
  r: Review,
  key: string,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
  optional = true,
) {
  check(
    r,
    key,
    (v) =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max,
    "Use an integer from " + min + " through " + max,
    optional,
  );
}
function artifacts(r: Review, c: ImportedCall) {
  if (c.name !== "managedArtifacts") {
    if (c.invalidOptions) r.errors.add("Supply a synthetic fixture object");
    if (
      c.name === "createArtifactService" ||
      c.name === "createArtifactTools"
    ) {
      const service = c.name === "createArtifactService";
      const keys = service
        ? ["store", "registry"]
        : ["service", "ownerId", "createdBy"];
      for (const key of keys) {
        const v = c.argumentLiteral!(1, key);
        if (v === unknown) {
          if (
            ["ownerId", "createdBy"].includes(key) &&
            c.argumentMembers?.(1, key, "registry")
          )
            r.errors.add("Supply a string for " + key);
          else if (
            c.argumentMembers?.(1, key, "list") ||
            c.argumentField?.(1, key)?.callback === true
          )
            r.errors.add("Invalid " + key + " in the second argument");
          else if (!c.argumentMembers?.(1, key, "registry")) r.pending.add(key);
        } else if (!(["ownerId", "createdBy"].includes(key) && text(v)))
          r.errors.add("Supply " + key + " in the second argument");
      }
    }
    check(r, "synthetic", (v) => v === true, "Explicitly set true");
    if (r.prod)
      r.errors.add(
        "Use managedArtifacts in production. Legacy fixtures are synthetic only",
      );
    return;
  }
  for (const k of ["authority.durable", "store.protected"])
    check(r, k, (v) => v === true, "Require true");
  for (const k of [
    "authority.agency.execute",
    "store.transaction",
    "blob.pinExact",
    "blob.inspectExactPin",
    "blob.read",
    "blob.release",
    "maintenance",
    "identity",
    "authorize",
    "share",
    "asset",
    "grant",
    "review",
  ])
    r.callback(k);
}
function attest(r: Review, c: ImportedCall) {
  const prefix = [
    "defineGithubWorkflowIdentity",
    "githubCertificateIdentity",
  ].includes(c.name)
    ? ""
    : "identity.";
  if (c.invalidOptions) r.errors.add("Supply an attestation options object");
  if (prefix) r.object("identity");
  check(
    r,
    prefix + "issuer",
    (v) => v === "https://token.actions.githubusercontent.com",
    "Use the GitHub Actions issuer",
  );
  const patterns: Record<string, RegExp> = {
    repository: /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
    ref: /^refs\/(heads|tags)\/[^@\s]+$/,
    sha: /^[a-f0-9]{40}$/,
    workflowPath: /^\.github\/workflows\/[^/@]+\.ya?ml$/,
  };
  for (const [key, pattern] of Object.entries(patterns))
    check(
      r,
      prefix + key,
      (v) => typeof v === "string" && pattern.test(v.trim()),
      "Invalid GitHub workflow value",
    );
  if (!prefix) return;
  function path(key: string) {
    check(
      r,
      key,
      (v) =>
        typeof v === "string" &&
        text(v) &&
        !v.trim().startsWith("-") &&
        !v.trim().endsWith("/"),
      "Supply a file path without a leading dash or NUL",
    );
  }
  if (c.name.startsWith("createBlob")) path("artifactPath");
  else if (c.name.startsWith("createImage")) {
    check(
      r,
      "imageReference",
      (v) =>
        typeof v === "string" &&
        /^[a-z0-9.-]+(:[0-9]+)?(\/[a-z0-9]+([._-][a-z0-9]+)*)+@sha256:[a-f0-9]{64}$/.test(
          v,
        ),
      "Specify a canonical image pinned by SHA-256",
    );
    if (c.name === "createImagePublicationCommands") {
      path("provenancePath");
      path("sbomPath");
    }
  } else {
    const repo = r.get("identity.repository");
    check(
      r,
      "invocationUrl",
      (v) => {
        const u = typeof v === "string" ? URL.parse(v) : null;
        return (
          !!u &&
          u.protocol === "https:" &&
          u.hostname === "github.com" &&
          !u.search &&
          !u.hash &&
          /^\/[^/]+\/[^/]+\/actions\/runs\/[1-9]\d*$/.test(u.pathname) &&
          (typeof repo !== "string" ||
            u.pathname.startsWith("/" + repo.trim() + "/"))
        );
      },
      "Use the repository's HTTPS GitHub Actions run URL",
    );
  }
}
function audit(r: Review, c: ImportedCall) {
  if (c.invalidOptions) r.errors.add("Use an audit options object");
  if (c.method === "append") {
    identity(r, "kind");
    bound(r, "at", 0, Number.MAX_SAFE_INTEGER, c.name === "createAudit");
    for (const k of ["actor", "target"])
      check(r, k, (v) => typeof v === "string", "Supply a string", true);
    if (r.get("metadata") !== absent) r.object("metadata");
  } else if (c.method === "list") {
    bound(r, "limit", 1);
    bound(r, "since", 0);
    bound(r, "until", 0);
  } else if (c.name === "memorySink") r.limit("max");
  else if (c.name === "consoleSink") {
    check(
      r,
      "stream",
      (v) => v === "log" || v === "error",
      "Choose log or error",
      true,
    );
    r.callback("stringify", true);
  } else if (c.name === "createAudit") {
    r.limit("maxPending");
    for (const k of ["clock", "onError"]) r.callback(k, true);
    const sinks = c.argumentMembers?.(0, "sinks", "list");
    if (!sinks && r.get("sinks") === unknown && !c.objectLiteral?.("sinks"))
      r.pending.add("sinks");
    else if (!sinks?.length)
      r.errors.add("Supply a nonempty array of audit sinks");
    for (const sink of sinks ?? []) {
      if (
        sink.literal("$self") !== unknown ||
        sink.callback("$self") === true ||
        sink.items?.("$self")
      ) {
        r.errors.add("Use an audit sink object");
        continue;
      }
      for (const k of ["append", "flush", "close", "list", "prune"]) {
        const fn = sink.callback(k);
        if (fn === unknown) r.pending.add("sink." + k);
        else if (fn !== true && (k === "append" || fn !== absent))
          r.errors.add("Supply a function for sink." + k);
      }
      const name = sink.literal("name"),
        best = sink.literal("bestEffort");
      if (name === unknown || best === unknown) r.pending.add("sink settings");
      if (name !== unknown && name !== absent && !text(name))
        r.errors.add("Supply a valid sink name");
      if (best !== unknown && best !== absent && typeof best !== "boolean")
        r.errors.add("Use a boolean for bestEffort");
    }
  } else {
    if (c.name === "auditSinkDelivery" && r.get("bestEffort") === true)
      r.errors.add("Outbox delivery requires a required sink");
    r.callback("append");
    for (const k of ["flush", "close", "list", "prune"]) r.callback(k, true);
    if (r.get("name") !== absent) identity(r, "name");
    check(
      r,
      "bestEffort",
      (v) => typeof v === "boolean",
      "Supply a boolean",
      true,
    );
  }
}
function postgres(r: Review, c: ImportedCall) {
  const native = c.name === "createPostgresAuditSink";
  if (c.invalidOptions) r.errors.add("Supply a Postgres options object");
  if (c.method) {
    bound(r, "limit", 1, native ? 10000 : 1000);
    return;
  }
  if (c.name.includes("Drizzle")) {
    if (r.object("db"))
      for (const k of ["insert", "select", "delete"]) r.callback("db." + k);
    return;
  }
  check(
    r,
    "table",
    (v) => typeof v === "string" && /^[a-zA-Z_][a-zA-Z0-9_]{0,52}$/.test(v),
    "Use a simple SQL identifier of at most 53 characters",
    true,
  );
  if (native) {
    r.callback("sql");
    check(
      r,
      "ensureSchema",
      (v) => typeof v === "boolean",
      "Supply a boolean",
      true,
    );
    if (c.callback?.("sql") === true || c.callback?.("sql") === unknown)
      r.pending.add("sql.unsafe");
  }
}
function s3(r: Review, c: ImportedCall) {
  if (c.invalidOptions) r.errors.add("Supply an S3 options object");
  if (c.name === "auditObjectKey") {
    const parts = ["tenant", "destination", "eventId"];
    for (const k of parts) identity(r, k);
    try {
      const values = parts.map(r.get);
      if (values.every((v) => typeof v === "string")) {
        const key =
          "audit/outbox/v1/" +
          values.map((v) => "id-" + encodeURIComponent(String(v))).join("/") +
          ".jsonl";
        if (key.length > 1024)
          r.errors.add("Shorten the encoded S3 key to at most 1024 bytes");
      }
    } catch {
      r.errors.add("Use valid Unicode in delivery identifiers");
    }
  } else if (c.method === "resolve") {
    for (const k of ["actor", "reason", "reviewId"]) identity(r, k);
    check(
      r,
      "decision",
      (v) => v === "retry" || v === "confirm",
      "Choose retry or confirm",
    );
  } else if (c.method === "append") {
    identity(r, "kind");
    bound(r, "at", 0, 8640000000000000, false);
  } else {
    r.callback("put");
    for (const k of ["keyFor", "clock", "onPutError", "onReview"])
      r.callback(k, true);
    for (const k of ["maxBatchSize", "maxBatchBytes"]) r.limit(k);
    bound(r, "flushIntervalMs", 0, 2147483647);
    check(r, "prefix", (v) => typeof v === "string", "Supply a string", true);
  }
}
