import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { lt, valid } from "semver";
const pkg = "@absolutejs/secrets";
const storage = [
  "createSecretBroker",
  "envAdapter",
  "inMemoryAdapter",
  "encryptedFileAdapter",
  "rotateMasterKey",
  "compositeAdapter",
];
const grants = [
  "createCredentialOperationBroker",
  "createMemoryCredentialGrantStore",
  "createPostgresCredentialGrantStore",
  "credentialSecretPath",
];
const names = new Map([
  [pkg, [...storage, ...grants, "defineSecretOverlapRotation"]],
  [pkg + "/broker", storage],
  [pkg + "/agent", grants],
]);
export function secretApis(name: string) {
  return name === pkg ? [...names] : [];
}
export function inspectSecrets(
  call: ImportedCall,
  loc: SourceLocation,
  name: string,
  production: boolean,
  version?: string,
): Check | undefined {
  if (name !== pkg || !names.get(call.from)?.includes(call.name)) return;
  const factory = call.name,
    method = call.method;
  const store =
    factory === "createPostgresCredentialGrantStore" ||
    factory === "createMemoryCredentialGrantStore";
  if (
    method &&
    !(
      (store && ["put", "review"].includes(method)) ||
      (factory === "createCredentialOperationBroker" && method === "request")
    )
  )
    return;
  const api = method ? factory + "." + method : factory;
  const errors: string[] = [],
    warnings: string[] = [];
  const prod = production && !call.outsideProduction;
  let pending = false;
  const get = (field: string) => call.literal(field);
  const check = (
    field: string,
    test: (v: unknown) => boolean,
    optional = false,
  ) => {
    const value = get(field);
    if (value === unknown) pending = true;
    else if (!(optional && value === absent) && !test(value))
      errors.push("Check " + field);
  };
  const required = (field: string) =>
    check(field, (v) => typeof v === "string" && !!v.trim());
  const integer = (field: string, min = 0, optional = false) =>
    check(
      field,
      (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= min,
      optional,
    );
  const object = (field: string) => {
    if (get(field) !== unknown || call.isArray?.(field))
      errors.push("Supply " + field);
    else pending = true;
  };
  const id = (field: string) =>
    check(
      field,
      (v) =>
        typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(v),
    );
  if (
    version &&
    valid(version) &&
    lt(version, "0.11.0") &&
    grants.includes(factory)
  )
    warnings.push("Migrate credential grants to Secrets 0.11");
  else if (method === "request" || method === "put") {
    for (const key of ["tenantId", "grantId"]) id(key);
    for (const key of ["agentId", "organizationId", "userId"])
      id((method === "put" ? "" : "actor.") + key);
    if (method === "request") {
      id("operation");
      id("idempotencyKey");
      check(
        "destination",
        (v) =>
          typeof v === "string" &&
          /^https:\/\/[^/\\?#@\s]+(?:[/?][^\\#\s]*)?$/i.test(v) &&
          URL.canParse(v),
      );
    } else {
      id("secretName");
      id("provider");
      integer("maximumUses", 1);
      integer("used");
      integer("createdAt");
      integer("expiresAt", 1);
      const start = get("createdAt"),
        end = get("expiresAt"),
        used = get("used"),
        max = get("maximumUses");
      if (typeof start === "number" && typeof end === "number" && end <= start)
        errors.push("Check grant expiry");
      if (typeof used === "number" && typeof max === "number" && used > max)
        errors.push("Check used");
      for (const field of ["allowedOrigins", "scopes"]) {
        if (get(field) === absent || call.stringList?.(field) === false)
          errors.push("Check " + field);
        else {
          const values = call.members?.(field, "list");
          if (!values) pending = true;
          else if (!values.length) errors.push("Supply " + field);
          else
            for (const item of values) {
              const raw = item.literal("$self");
              if (raw === unknown) pending = true;
              else if (
                typeof raw !== "string" ||
                (field === "scopes"
                  ? !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(raw)
                  : !/^https:\/\/[^/\\?#@\s]+\/?$/i.test(raw) ||
                    !URL.canParse(raw))
              )
                errors.push("Check " + field);
            }
        }
      }
    }
  } else if (method === "review") {
    id("grantId");
    id("attempt");
    id("operator");
    required("reason");
    integer("at");
    check("decision", (v) => v === "retry" || v === "confirm");
  } else if (factory === "createCredentialOperationBroker") {
    object("store");
    object("secrets");
    const providers = call.members?.("providers", "list");
    if (!providers) {
      if (get("providers") === unknown) pending = true;
      else errors.push("Supply providers");
    } else {
      if (!providers.length) errors.push("Supply providers");
      const seen = new Set<string>();
      for (const item of providers) {
        const label = item.literal("provider");
        if (label === unknown) pending = true;
        else if (typeof label !== "string" || !label.trim() || seen.has(label))
          errors.push("Check unique provider names");
        else seen.add(label);
        const project = item.callback("project");
        if (project === unknown) pending = true;
        else if (project !== true)
          errors.push("Supply a project callback for each provider");
        if (item.literal("operations") !== unknown)
          errors.push("Supply provider operations");
      }
    }
  } else if (
    factory === "createMemoryCredentialGrantStore" ||
    factory === "inMemoryAdapter"
  ) {
    if (prod) warnings.push("Use durable storage in production");
  } else if (factory === "createPostgresCredentialGrantStore") {
    object("client");
    check(
      "namespace",
      (v) => typeof v === "string" && /^[a-z_][a-z0-9_]*$/.test(v),
      true,
    );
  } else if (factory === "envAdapter") {
    const prefix = get("prefix");
    if (prod && (prefix === absent || prefix === ""))
      warnings.push("Scope environment secrets with a prefix");
    else check("prefix", (v) => typeof v === "string", true);
  } else if (factory === "createSecretBroker") {
    object("adapter");
    integer("cacheTtlMs", 0, true);
    integer("redactionMinLength", 1, true);
    const encodings = call.members?.("redactionEncodings", "list");
    if (
      encodings &&
      (!encodings.length ||
        encodings.some((item) => {
          const e = item.literal("$self");
          return e !== unknown && e !== "plain" && e !== "base64";
        }))
    )
      errors.push("Check redactionEncodings");

    if (prod && get("audit") === absent)
      warnings.push("Configure a sanitized audit hook");
  } else if (
    factory === "encryptedFileAdapter" ||
    factory === "rotateMasterKey"
  ) {
    required("path");
    for (const k of factory === "rotateMasterKey"
      ? ["oldKey", "newKey"]
      : ["key"]) {
      const type = get(k + ".type");
      if (type === unknown) pending = true;
      else if (type === "raw") object(k + ".bytes");
      else if (type === "passphrase") {
        required(k + ".passphrase");
        if (typeof get(k + ".passphrase") === "string")
          errors.push("Load passphrases outside source");
      } else errors.push("Check " + k + ".type");
    }
    const field =
      factory === "rotateMasterKey"
        ? "newPbkdf2Iterations"
        : "pbkdf2Iterations";
    integer(field, 1, true);
    const rounds = get(field);
    if (typeof rounds === "number" && rounds > 10000000)
      errors.push("Check iteration limit");
  } else if (factory === "credentialSecretPath") {
    for (const k of ["tenantId", "organizationId", "secretName"]) id(k);
  } else if (factory === "defineSecretOverlapRotation") {
    integer("currentVersion", 1);
    integer("previousVersion", 1);
    integer("overlapExpiresAt");
    integer("verifiedAt", 0, true);
    const c = get("currentVersion"),
      p = get("previousVersion"),
      end = get("overlapExpiresAt"),
      proof = get("verifiedAt");
    if (typeof c === "number" && typeof p === "number" && c <= p)
      errors.push("Require increasing versions");
    if (typeof end === "number" && typeof proof === "number" && proof >= end)
      errors.push("Verification must precede expiry");
  } else pending = true;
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
      factory,
    },
    status: errors.length
      ? "fail"
      : warnings.length
        ? "warn"
        : pending
          ? "skip"
          : "ok",
    detail:
      [...new Set([...errors, ...warnings])].join(". ") ||
      (pending
        ? "Check dynamic secret policy at runtime."
        : "Static secret settings checked. No credentials read."),
  };
}
