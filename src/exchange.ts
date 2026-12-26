import { reviewProtocol } from "./protocol.js";
import type { Check } from "./index.js";
import { record } from "./discover.js";
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
  type SourceMember,
} from "./source.js";

const base = "@absolutejs/agent-exchange";
export const conformance = base + "-provider-conformance";
const gmail = "GOOGLE_GMAIL_OAUTH_PROVIDER";
const core = [
  "createAgentExchangeSender",
  "createAgentExchangeReceiver",
  "createAgentExchangeStandingMandateAuthority",
];
const transfer = "@absolutejs/secure-transfer";
const messaging = "@absolutejs/secure-messaging";
const rules = new Map<string, string[]>([
  [
    transfer,
    [
      "createSecureTransferClient",
      "initializeTransferCapacity",
      "createPostgresAttachmentStore",
      "createSyntheticAttachmentStore",
    ],
  ],
  [
    transfer + "-local",
    [
      "localSecureTransferStore",
      "localProtectedReceiptStore",
      "localSecureTransferRevocationStore",
    ],
  ],
  [
    transfer + "-s3",
    [
      "s3SecureTransferStore",
      "s3ProtectedReceiptStore",
      "s3SecureTransferRevocationStore",
    ],
  ],
  [transfer + "-webcrypto", ["createSecureTransferWebcryptoReceiptProtector"]],
  [
    messaging,
    [
      "createSecureMessagingClient",
      "createMessagingDirectory",
      "createSyntheticEnrollmentStore",
    ],
  ],
  [messaging + "/health", ["createSecureMessagingHealthChecks"]],
  [
    messaging + "-postgres",
    [
      "createPostgresSecureMessagingStore",
      "createPostgresEnrollmentStore",
      "createPostgresMessagingCheckpoints",
      "createCheckpointedEnrollmentStore",
      "provisionMessagingRecovery",
    ],
  ],
  [messaging + "-postgres/ledger", ["createPostgresMessagingLedger"]],
  [messaging + "-redis", ["createRedisSecureMessagingStore"]],
  [
    messaging + "-federation",
    [
      "createPostgresFederationStore",
      "authenticateFederationEnvelope",
      "verifyFederationEnvelope",
    ],
  ],
  [
    messaging + "-federation-https",
    [
      "createHttpsFederationTransportAdapter",
      "acceptFederationHttpsRequest",
      "createFederationHttpsPeerDirectory",
    ],
  ],
  [
    messaging + "-federation-webcrypto",
    ["createWebCryptoFederationSignatureProvider"],
  ],
  [messaging + "-federation-mimi", ["createMimiDraftProfile"]],
  [messaging + "-federation-delivery", ["createFederatedDeliveryService"]],
  [
    messaging + "-store-conformance",
    [
      "runSecureMessagingStoreConformance",
      "runSecureMessagingDurabilityUncertaintyConformance",
    ],
  ],
  [base, core],
  ["@absolutejs/agent/exchange", core],
  [base + "-broker", ["createTokenConfinedBroker"]],
  [
    base + "-permissions",
    [
      "createAgentExchangePermissionManager",
      "createPostgresAgentExchangePermissionStore",
    ],
  ],
  [
    base + "-mandate-stores",
    [
      "createRedisAgentExchangeMandateStore",
      "createPostgresAgentExchangeMandateStore",
    ],
  ],
  [
    base + "-mandate-webcrypto",
    ["createWebCryptoMandateJwsSigner", "createWebCryptoMandateJwsVerifier"],
  ],
  [
    base + "-postgres",
    [
      "createPostgresAgentExchangeStores",
      "createPostgresExchangeOperations",
      "createWebCryptoExchangeCodec",
    ],
  ],
  [
    base + "-oauth",
    ["createHardenedOAuthAuthorizationClient", "redeemOAuthGrant"],
  ],
  [
    base + "-oauth-stores",
    [
      "createRedisOAuthAuthorizationSessionStore",
      "createPostgresOAuthAuthorizationSessionStore",
      "createWebCryptoOAuthSessionSealer",
    ],
  ],
  [base + "-oauth-webcrypto", ["createWebCryptoDpopProofSigner"]],
  [base + "-webauthn/client", ["approveAgentExchangeWithPasskey"]],
  [base + "-google", [gmail]],
  [base + "-microsoft", ["createMicrosoftGraphOAuthProvider"]],
  [
    base + "-webauthn",
    [
      "createWebAuthnAgentExchangeApprovalProvider",
      "createWebAuthnAgentExchangeMandateApprovalProvider",
    ],
  ],
  [
    base + "-secure-messaging",
    [
      "createAgentExchangeSecureMessagingHandler",
      "createAgentExchangeSecureMessagingTransport",
    ],
  ],
  [
    base + "-secure-messaging-stores",
    [
      "createMemoryAgentExchangeReceiptStore",
      "createRedisAgentExchangeReceiptStore",
      "createPostgresAgentExchangeReceiptStore",
    ],
  ],
  [
    base + "-a2a",
    [
      "createAgentExchangeA2aHandler",
      "createAgentExchangeA2aClient",
      "connectAgentExchangeA2a",
    ],
  ],
  [base + "-email", ["createEmailVerificationCodeSource"]],
  [base + "-destinations", ["createAgentExchangeDestinationRegistry"]],
  [base + "-http-destination", ["createAgentExchangeHttpDestination"]],
  [
    base + "-browser",
    ["createBrowserVerificationDestination", "createExtensionVerificationPage"],
  ],
  [base + "-local", ["createLocalCodeRecipient", "clipboardServiceProfile"]],
  [
    base + "-discovery",
    ["discoverVerificationService", "verificationServiceOrigin"],
  ],
  [
    conformance,
    [
      "inspectOAuthConformance",
      "inspectSandboxA2aConformance",
      "evaluateOAuthProviderConformance",
      "assertPhishingResistantOAuthProvider",
      "evaluateAgentExchangeA2aConformance",
      "assertAgentExchangeA2aConformance",
    ],
  ],
]);
export const exchangeApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export const exchangeValues = (pkg: string) =>
  pkg === base + "-google" ? [JSON.stringify([pkg, gmail])] : [];

// Contract 1 accepts only the complete, fixed boolean sets. Never print report-supplied labels.
const oauth = [
  "authorizationCode",
  "issuerIdentification",
  "par",
  "pkceS256",
  "rar",
  "resourceIndicators",
  "senderConstrainedAccessTokens",
];
const a2a = [
  "discovery",
  "profile",
  "authentication-before-parsing",
  "credential-separation",
  "negotiation",
  "prepared-execution",
  "task-redaction",
  "replay-convergence",
];
export function exchangeReport(
  data: Record<string, unknown>,
): Pick<Check, "status" | "detail"> | undefined {
  const { profile, checks } = data;
  const keys =
    profile === "oauth" ? oauth : profile === "a2a" ? a2a : undefined;
  if (
    !keys ||
    !record(checks) ||
    Object.keys(data).length !== 6 ||
    Object.keys(checks).length !== keys.length ||
    keys.some(
      (key) => !Object.hasOwn(checks, key) || typeof checks[key] !== "boolean",
    )
  )
    return;
  const failures = keys.filter((key) => !checks[key]);
  const label =
    profile === "oauth" ? "Hardened OAuth descriptor" : "Sandbox A2A";
  return failures.length
    ? {
        status: "fail",
        detail:
          label +
          " checks missing or failed: " +
          failures.join(", ") +
          ". " +
          (profile === "oauth"
            ? "Choose a supported profile or a different provider."
            : "Review the sandbox findings before enabling execution."),
      }
    : {
        status: "ok",
        detail: label + " passed all " + keys.length + " reported checks.",
      };
}

const memoryStores = new Map<string, string[]>([
  [
    base,
    [
      "createMemoryAgentExchangeStore",
      "createMemoryAgentExchangeReplayStore",
      "createMemoryAgentExchangeMandateStore",
    ],
  ],
  [base + "-broker", ["createMemoryTokenConfinedBrokerStore"]],
  [base + "-oauth-stores", ["createMemoryOAuthAuthorizationSessionStore"]],
  [
    base + "-secure-messaging",
    ["createMemoryAgentExchangeSecureMessagingReceiptStore"],
  ],
  [
    base + "-secure-messaging-stores",
    ["createMemoryAgentExchangeReceiptStore"],
  ],
  ["@absolutejs/a2a", ["createMemoryA2aTaskStore"]],
]);
export function inspectExchange(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  environment: Set<string>,
  version?: string,
): Check | undefined {
  if (call.method || !rules.get(call.from)?.includes(call.name)) return;
  // These contracts are fully reviewed by the pinned extension handlers.
  if (
    call.name === "clipboardServiceProfile" ||
    (call.name === "createPostgresAgentExchangePermissionStore" &&
      version === "0.3.3")
  )
    return;
  const review = factoryReview(
    call,
    loc,
    pkg,
    production,
    pkg.startsWith(messaging) || pkg.startsWith(transfer)
      ? "messaging"
      : "exchange",
  );
  if (call.from === base + "-a2a") reviewProtocol(call, review, version);
  const {
    api,
    prod,
    errors,
    warnings,
    pending,
    get,
    required,
    object,
    text,
    callback,
    limit,
    finish,
  } = review;
  const invalid = (key: string) => errors.add("Check " + key);
  function adapter(key: string, ...methods: string[]) {
    const factory = call.factory(key);
    if (typeof factory === "object" && !factory.asValue) {
      const from =
        factory.from === "@absolutejs/agent/exchange" ? base : factory.from;
      if (memoryStores.get(from)?.includes(factory.name)) {
        if (prod)
          warnings.add(
            "Use durable shared storage for " +
              key +
              " across restarts and replicas",
          );
        return;
      }
    }
    if (object(key)) for (const method of methods) callback(key + "." + method);
  }
  function bounded(key: string, max: number, min = 1) {
    limit(key, min);
    const v = get(key);
    if (typeof v === "number" && v > max)
      errors.add("Limit " + key + " to " + max);
  }
  function flag(key: string) {
    const value = get(key);
    if (value === unknown) pending.add(key);
    else if (value !== absent && typeof value !== "boolean") invalid(key);
    else if (prod && value === true)
      warnings.add("Review production use of " + key);
  }
  function url(
    value: unknown,
    key: string,
    mode:
      | "endpoint"
      | "issuer"
      | "origin"
      | "exact"
      | "fixed"
      | "public"
      | "sandbox" = "endpoint",
  ) {
    if (value === unknown) {
      pending.add(key);
      return;
    }
    try {
      if (typeof value !== "string") throw Error();
      const u = new URL(value);
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
      const dev =
        (mode === "sandbox" &&
          local &&
          u.hostname !== "[::1]" &&
          u.protocol === "http:") ||
        (mode === "origin" &&
          local &&
          u.protocol === "http:" &&
          get("allowInsecureLocalhost") === true);
      if (
        (u.protocol !== "https:" && !dev) ||
        u.username ||
        u.password ||
        u.hash ||
        (["issuer", "fixed", "origin", "exact"].includes(mode) && u.search) ||
        (mode === "origin" && u.pathname !== "/") ||
        ((mode === "exact" || mode === "sandbox") && u.origin !== value) ||
        (mode === "public" &&
          (local ||
            u.port ||
            !u.hostname.includes(".") ||
            /^[0-9\[]/.test(u.hostname)))
      )
        throw Error();
      return u;
    } catch {
      errors.add(
        "Use " +
          (mode === "exact" || mode === "origin"
            ? "an HTTPS origin"
            : "an HTTPS URL") +
          " without credentials or a fragment for " +
          key,
      );
    }
  }
  function list(key: string, allowEmpty = false) {
    const rows = call.members?.(key, "list");
    if (!rows) {
      if (get(key) === absent || call.invalidList?.(key))
        errors.add("Supply an array for " + key);
      else pending.add(key);
    } else if (!allowEmpty && !rows.length)
      errors.add("Supply at least one entry for " + key);
    return rows ?? [];
  }
  function strings(key: string, valid: (v: string) => boolean = () => true) {
    const result = new Set<string>();
    for (const row of list(key)) {
      const v = row.literal("$self");
      if (v === unknown) pending.add(key);
      else if (typeof v !== "string" || !v.trim() || !valid(v)) invalid(key);
      else result.add(v);
    }
    return result;
  }
  function field(
    row: SourceMember,
    key: string,
    label: string,
    seen?: Set<string>,
  ) {
    const v = row.literal(key);
    if (v === unknown) pending.add(label);
    else if (typeof v !== "string" || !v.trim()) invalid(label);
    else if (
      api === "createAgentExchangePermissionManager" &&
      (v.includes("*") || v.length > 2048)
    )
      invalid(label);
    else if (seen?.has(v)) errors.add("Use distinct " + label);
    else seen?.add(v);
  }
  function identifiers(row: SourceMember, key: string) {
    const values = row.list?.(key);
    const found = new Set<string>();
    if (!values && row.literal(key) === unknown && !row.object(key))
      pending.add(key);
    else if (!values?.length) invalid(key);
    for (const value of values ?? []) {
      if (value === unknown) pending.add(key);
      else if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim() !== value ||
        Buffer.byteLength(value) > 512 ||
        found.has(value)
      )
        invalid(key);
      else found.add(value);
    }
    return found;
  }
  function secret(key: string) {
    const value = get(key);
    if (typeof value === "string")
      errors.add("Keep literal credentials out of " + key);
    const env = call.envKey?.(key);
    if (env && !environment.has(env))
      warnings.add("Set the environment variable used by " + key);
  }
  function oauthProfile() {
    if (!object("profile")) return;
    secret("profile.clientSecret");
    url(get("profile.issuer"), "profile.issuer", "issuer");
    for (const k of [
      "authorizationEndpoint",
      "pushedAuthorizationRequestEndpoint",
      "tokenEndpoint",
      "redirectUri",
      "resource",
    ])
      url(get("profile." + k), "profile." + k);
    text("profile.clientId");
    const id = get("profile.clientId");
    if (typeof id === "string" && id.length > 512) invalid("profile.clientId");
    strings("profile.scopes", (s) => !/[\s]/.test(s));
    if (object("profile.authorizationDetails")) {
      const key = "profile.authorizationDetails.";
      text(key + "type");
      const type = get(key + "type");
      if (typeof type === "string" && type.length > 256) invalid(key + "type");
      strings(key + "actions", (s) => s.length <= 256);
      strings(key + "locations", (s) => !!url(s, key + "locations"));
    }
  }
  function descriptor() {
    for (const k of [
      "issuer",
      "authorizationEndpoint",
      "tokenEndpoint",
      "resource",
      "documentationUrl",
    ])
      url(get(k), k);
    text("provider");
    strings("recommendedScopes", (s) => s.length <= 512 && !/\s/.test(s));
    if (object("capabilities"))
      for (const name of oauth) {
        const value = get("capabilities." + name);
        if (value === unknown) pending.add(name);
        else if (
          name === "senderConstrainedAccessTokens"
            ? !["dpop", "mtls"].includes(String(value))
            : value !== "supported"
        )
          errors.add("Hardened OAuth requires " + name);
      }
  }
  if (api === gmail) {
    if (!call.asValue) errors.add("Use the Gmail descriptor as a value");
    else
      pending.add("Gmail descriptor eligibility via inspectOAuthConformance");
    return finish();
  }
  if (api === "createMicrosoftGraphOAuthProvider") {
    const tenant = get("$self");
    if (
      tenant === unknown &&
      !call.invalidOptions &&
      !call.objectLiteral?.("$self")
    )
      pending.add("Microsoft tenant");
    else if (
      typeof tenant !== "string" ||
      !/^[\da-f]{8}-[\da-f]{4}-[1-5][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
        tenant,
      )
    )
      errors.add("Use one specific Microsoft tenant UUID");
    return finish();
  }
  if (api === "verificationServiceOrigin") {
    url(get("$self"), "service origin", "public");
    return finish();
  }
  if (api === "createWebCryptoOAuthSessionSealer") {
    if (
      get("$self") === unknown &&
      !call.objectLiteral?.("$self") &&
      !call.invalidOptions
    )
      pending.add("non-exportable AES-GCM key with encrypt and decrypt usages");
    else
      errors.add("Use a non-exportable AES-GCM CryptoKey for session sealing");
    return finish();
  }
  if (api === "createAgentExchangeDestinationRegistry") {
    const ids = new Set<string>();
    const routes = new Map<string, Set<string>>();
    for (const row of list("$self")) {
      field(row, "descriptor.id", "destination IDs", ids);
      url(row.literal("descriptor.origin"), "destination origin", "exact");
      const operations = identifiers(row, "descriptor.operations"),
        kinds = identifiers(row, "descriptor.secretKinds");
      const origin = row.literal("descriptor.origin");
      if (typeof origin === "string") {
        for (const operation of operations) {
          const key = JSON.stringify([origin, operation]);
          const seen = routes.get(key) ?? new Set<string>();
          for (const kind of kinds) {
            if (seen.has(kind))
              errors.add(
                "Assign each origin, operation and secret kind to a single destination",
              );
            seen.add(kind);
          }
          routes.set(key, seen);
        }
      }
      const submit = row.callback("submit");
      if (submit === unknown) pending.add("destination submit");
      else if (submit !== true) invalid("destination submit");
    }
    return finish();
  }
  if (api === "createWebCryptoDpopProofSigner" && get("$self") === absent)
    return finish();
  if (api === "initializeTransferCapacity") {
    const read = (key: string) => call.argumentLiteral?.(1, key) ?? absent;
    for (const key of [
      "tenantId",
      "reviewer",
      "evidence",
      "inventoryComplete",
      "writersStopped",
      "policy.inactivityMs",
      "policy.cleanupLeaseMs",
      ...["tenant", "user"].flatMap((scope) =>
        ["bytes", "records", "uploads"].map((k) => "policy." + scope + "." + k),
      ),
    ]) {
      const value = read(key);
      if (value === unknown) {
        pending.add(key);
        continue;
      }
      if (key.startsWith("policy.")) {
        if (
          typeof value !== "number" ||
          !Number.isSafeInteger(value) ||
          value < 1
        )
          invalid(key);
        if (key.startsWith("policy.user.")) {
          const max = read(key.replace(".user.", ".tenant."));
          if (
            typeof max === "number" &&
            typeof value === "number" &&
            value > max
          )
            invalid(key);
        }
      } else if (key === "writersStopped" || key === "inventoryComplete") {
        if (value !== true) invalid(key);
      } else if (typeof value !== "string" || !value.trim()) invalid(key);
    }
    if (read("inventory") !== unknown) invalid("inventory");
    if (call.argumentLiteral?.(0) !== unknown) invalid("store");
    return finish();
  }
  if (api === "createSyntheticAttachmentStore") {
    if (prod)
      errors.add("Replace synthetic attachment storage with a durable ledger");
    return finish();
  }
  if (call.invalidOptions || get("$self") === absent) {
    errors.add("Supply a configuration object");
    return finish();
  }
  const since = (min: string) =>
    !!version && Bun.semver.satisfies(version, ">=" + min);
  const scoped = since(
    call.from === "@absolutejs/agent/exchange" ? "0.53.0" : "0.8.0",
  );
  function guard(needsLedger: boolean) {
    if (get("guard") === "synthetic") {
      if (prod)
        errors.add("Replace the synthetic guard with live authorization");
      return;
    }
    if (object("guard")) {
      text("guard.tenantId");
      text("guard.callerId");
      callback("guard.authorize");
      if (get("guard.projectReference") !== "omit")
        callback("guard.projectReference");
    }
    if (needsLedger) {
      adapter("ledger", "execute");
      if (object("ledger")) {
        const durable = get("ledger.durable");
        if (durable === unknown) pending.add("ledger.durable");
        else if (durable !== true) invalid("ledger.durable");
      }
    }
  }
  function insist(key: string) {
    const value = get(key);
    if (value === unknown) pending.add(key);
    else if (value !== true) invalid(key);
  }
  switch (api) {
    case "createSecureTransferClient":
      if (!since("0.5.0"))
        errors.add(
          "Migrate Secure Transfer to 0.5 or later and initialize quotas after reviewing inventory offline",
        );
      for (const k of ["cryptoProvider", "store", "policy", "revocations"])
        required(k);
      if (object("access")) {
        if (object("access.actor")) {
          for (const k of ["tenantId", "identityId", "deviceId"])
            text("access.actor." + k);
          required("access.actor.enrollmentRevision");
          limit("access.actor.enrollmentRevision");
        }
        callback("access.authorize");
        callback("access.verifyStopped");
        required("access.store");
        required("access.protector");
        if (
          prod &&
          (get("access.synthetic") === true ||
            get("access.store.durability") === "synthetic")
        )
          errors.add("Remove synthetic attachment access in production");
      }
      if (get("resumable") !== absent && object("resumable")) {
        callback("resumable.verifySource");
        callback("resumable.createSha256");
        required("resumable.store");
        required("resumable.protector");
        required("resumable.leaseDurationMs");
        limit("resumable.leaseDurationMs");
        const ttl = get("policy.maximumTtlMs"),
          lease = get("resumable.leaseDurationMs");
        if (typeof ttl === "number" && typeof lease === "number" && lease > ttl)
          invalid("resumable.leaseDurationMs");
      }
      break;
    case "createPostgresAttachmentStore": {
      adapter("client", "transaction");
      const d = get("durability");
      if (d === unknown) pending.add("durability");
      else if (d !== "local-wal" && d !== "synchronous-replica")
        invalid("durability");
      break;
    }
    case "localProtectedReceiptStore":
    case "localSecureTransferStore":
    case "localSecureTransferRevocationStore":
      if (prod && !since("0.4.0"))
        errors.add(
          "Upgrade the local adapter to 0.4 and review old locks offline",
        );
      if (api === "localProtectedReceiptStore")
        for (const k of ["lockRetryMs", "lockTimeoutMs", "maximumLockAttempts"])
          limit(k);
      text("root");
      break;
    case "s3ProtectedReceiptStore":
    case "s3SecureTransferStore":
    case "s3SecureTransferRevocationStore":
      if (prod && !since("0.4.0"))
        errors.add(
          "Upgrade the S3 adapter to 0.4 and verify conditional deletion before cutover",
        );
      bounded("maximumConditionalRetries", 10, 0);
      text("bucket");
      adapter("client", "send");
      break;
    case "createSecureTransferWebcryptoReceiptProtector":
      if (required("key") && get("key") !== unknown) invalid("key");
      break;
    case "createSyntheticEnrollmentStore":
      if (prod)
        errors.add(
          "Synthetic enrollment storage cannot authorize production devices",
        );
      break;
    case "createPostgresMessagingCheckpoints":
    case "provisionMessagingRecovery":
    case "createCheckpointedEnrollmentStore": {
      if (!since("0.5.2"))
        errors.add(
          "Install messaging PostgreSQL 0.5.2 or later for independent checkpoints",
        );
      function cluster(key: string) {
        const id = get(key);
        if (id === unknown) pending.add(key);
        else if (typeof id !== "string" || !/^[1-9][0-9]{0,19}$/.test(id))
          invalid(key);
        return id;
      }
      function db(prefix: string) {
        adapter(prefix + "client", "transaction");
        const d = get(prefix + "durability");
        if (d === unknown) pending.add(prefix + "durability");
        else if (d !== "local-wal" && d !== "synchronous-replica")
          invalid(prefix + "durability");
        return cluster(prefix + "clusterId");
      }
      const provisioning = api === "provisionMessagingRecovery";
      const enrollment = db(provisioning ? "enrollment." : "");
      if (api === "createPostgresMessagingCheckpoints") break;
      if (!provisioning) {
        for (const [key, max] of [
          ["maxBytes", 1073741824],
          ["maxEntries", 100000],
        ] as const) {
          required(key);
          bounded(key, max);
        }
        callback("verifyReview");
        callback("verifyContinuity");
        const factory = call.factory("checkpoints");
        if (
          typeof factory === "object" &&
          factory.name === "createPostgresMessagingCheckpoints"
        ) {
          pending.add("Confirm distinct PostgreSQL cluster IDs at runtime");
          break;
        }
      }
      if (object("checkpoints")) {
        if (!provisioning) {
          insist("checkpoints.independent");
          callback("checkpoints.read");
          callback("checkpoints.compareAndSet");
        }
        const other = provisioning
          ? db("checkpoints.")
          : cluster("checkpoints.clusterId");
        if (typeof enrollment === "string" && other === enrollment)
          errors.add("Use distinct enrollment and checkpoint clusters");
      }
      break;
    }
    case "createPostgresEnrollmentStore": {
      if (!since("0.5.0"))
        errors.add(
          "Install the PostgreSQL enrollment migration and adapter 0.5 or later",
        );
      adapter("client", "transaction");
      const d = get("durability");
      if (d === unknown) pending.add("durability");
      else if (d !== "local-wal" && d !== "synchronous-replica")
        invalid("durability");
      break;
    }
    case "createMessagingDirectory": {
      if (!since("0.11.0"))
        errors.add("Upgrade Secure Messaging for independent recovery");
      if (object("recovery")) {
        insist("recovery.independent");
        callback("recovery.verifyContinuity");
      }
      text("tenantId");
      if (object("actor")) {
        text("actor.deviceId");
        text("actor.identityId");
        required("actor.revision");
        limit("actor.revision");
      }
      adapter(
        "authority",
        "authorize",
        "approve",
        "verifyEnrollment",
        "verifyPackage",
      );
      if (
        prod &&
        (get("synthetic") === true || get("store.durability") === "synthetic")
      )
        errors.add("Remove synthetic enrollment from production");
      const factory = call.factory("store");
      if (
        typeof factory === "object" &&
        factory.name === "createSyntheticEnrollmentStore" &&
        prod
      )
        errors.add("Use a durable enrollment store");
      if (
        typeof factory !== "object" ||
        factory.name !== "createPostgresEnrollmentStore"
      ) {
        if (object("store")) {
          callback("store.transaction");
          const d = get("store.durability");
          if (d === unknown) pending.add("store.durability");
          else if (
            d !== "durable" &&
            !(d === "synthetic" && get("synthetic") === true && !prod)
          )
            invalid("store.durability");
        }
      }
      break;
    }
    case "createSecureMessagingClient":
      required("enrollmentRevision");
      limit("enrollmentRevision");
      if (prod && get("syntheticDirectory") === true)
        errors.add("Remove syntheticDirectory in production");
      if (!since("0.11.0"))
        errors.add(
          "Migrate to Secure Messaging 0.11 and review pending frames offline",
        );
      adapter("lifecycle", "authorize", "verifyRejoin", "review");
      if (object("deliveryGuard")) {
        text("deliveryGuard.tenantId");
        callback("deliveryGuard.authorize");
        callback("deliveryGuard.review");
      }
      if (object("delivery")) {
        insist("delivery.durableDeduplication");
        for (const key of ["send", "receive", "acknowledge"])
          callback("delivery." + key);
      }
      adapter("store", "getDispatch", "changeDispatch", "commit", "listOutbox");
      adapter("membershipPolicy", "authorize", "reviewInvitation");
      required("deviceCredential");
      required("keyPackageDirectory");
      {
        const factory = call.factory("keyPackageDirectory");
        if (
          typeof factory !== "object" ||
          factory.name !== "createMessagingDirectory"
        ) {
          if (object("keyPackageDirectory")) {
            adapter(
              "keyPackageDirectory.continuity",
              "read",
              "change",
              "consumeInvitation",
            );
            for (const m of [
              "lookup",
              "claim",
              "check",
              "finish",
              "recheck",
              "publish",
              "dispatch",
            ])
              callback("keyPackageDirectory." + m);
            if (
              prod &&
              get("keyPackageDirectory.durability") !== "durable" &&
              get("keyPackageDirectory.durability") !== unknown
            )
              invalid("keyPackageDirectory.durability");
          }
        }
      }
      required("policy");
      break;
    case "createSecureMessagingHealthChecks":
      limit("windowMs");
      limit("failAfter");
      limit("graceMs", 0);
      limit("outboxStaleAfterMs");
      if (get("store") !== absent)
        adapter("store", "listOutbox", "getDispatch");
      break;
    case "runSecureMessagingStoreConformance":
      callback("createStore");
      break;
    case "runSecureMessagingDurabilityUncertaintyConformance":
      callback("commitWithLostAcknowledgement");
      callback("resolveAuthoritativeStore");
      break;
    case "createPostgresMessagingLedger":
      text("tenantId");
      text("deviceId");
      adapter("runner", "transaction");
      adapter("codec", "seal", "open");
      break;
    case "createRedisSecureMessagingStore":
    case "createPostgresSecureMessagingStore": {
      const redis = api === "createRedisSecureMessagingStore";
      if (!since(redis ? "0.6.0" : "0.4.0"))
        errors.add("Upgrade the store for atomic dispatch review");
      text("tenantId");
      text("deviceId");
      required("client");
      limit("maximumStateBytes");
      limit("maximumOutboxBytes");
      limit(redis ? "commandTimeoutMs" : "statementTimeoutMs");
      if (redis) {
        if (object("durability")) {
          const mode = get("durability.mode");
          if (mode === unknown) pending.add("durability.mode");
          else if (mode === "memory") {
            if (prod)
              errors.add("Use persistent Redis for production deliveries");
          } else if (mode === "replicated" || mode === "aof") {
            required("durability.timeoutMilliseconds");
            limit("durability.timeoutMilliseconds");
            const key =
              mode === "aof"
                ? "durability.replicaFsyncs"
                : "durability.replicas";
            required(key);
            limit(key, mode === "aof" ? 0 : 1);
            if (prod && mode === "replicated")
              warnings.add("Verify persistence across Redis restarts");
          } else invalid("durability.mode");
        }
      } else {
        const mode = get("durability");
        if (mode === unknown) pending.add("durability");
        else if (mode !== "local-wal" && mode !== "synchronous-replica")
          invalid("durability");
      }
      break;
    }
    case "createMimiDraftProfile":
      required("contentTypes");
      required("maximumFrameBytes");
      limit("maximumFrameBytes");
      if (get("experimentalOptIn") === unknown)
        pending.add("experimentalOptIn");
      else if (
        get("experimentalOptIn") !==
        "I understand MIMI drafts are work in progress"
      )
        invalid("experimentalOptIn");
      if (prod) warnings.add("Verify draft interoperability before production");
      break;
    case "createWebCryptoFederationSignatureProvider":
      text("keyId");
      text("localDomain");
      required("privateKey");
      callback("resolvePublicKey");
      if (typeof get("privateKey") === "string") invalid("privateKey");
      break;
    case "createFederationHttpsPeerDirectory":
      callback("resolveAddresses");
      adapter("client", "request");
      for (const k of [
        "maximumAdvertisementBytes",
        "maximumAdvertisementTtlMs",
        "maximumClockSkewMs",
      ]) {
        required(k);
        limit(k, k === "maximumClockSkewMs" ? 0 : 1);
      }
      break;
    case "createPostgresFederationStore":
      text("tenantId");
      text("deviceId");
      text("localDomain");
      required("limits");
      adapter("authority", "resolve", "authorize", "review");
      adapter("runner", "transaction");
      adapter("signatureProvider", "verify");
      required("capacity");
      bounded("capacity", 100000);
      required("leaseMs");
      bounded("leaseMs", 300000);
      break;
    case "authenticateFederationEnvelope":
    case "verifyFederationEnvelope":
      text("localDomain");
      required("limits");
      required("session");
      required("signed");
      required("now");
      adapter("signatureProvider", "verify");
      if (api === "verifyFederationEnvelope") {
        adapter("replayStore", "claim");
        if (prod)
          warnings.add("Keep one-shot replay claims outside leased delivery");
      } else if (prod)
        warnings.add(
          "Confirm durable inbox admission before handling authenticated data",
        );
      break;
    case "createHttpsFederationTransportAdapter":
    case "acceptFederationHttpsRequest":
      if (!since("0.1.0"))
        errors.add("Migrate both peers to HTTPS v2 receipts");
      text("localDomain");
      required("limits");
      if (object("inbox")) {
        insist("inbox.durable");
        text("inbox.localDomain");
        if (api === "acceptFederationHttpsRequest") callback("inbox.enqueue");
        else {
          callback("inbox.lease");
          callback("inbox.acknowledge");
        }
      }
      if (api === "acceptFederationHttpsRequest") required("request");
      else {
        adapter("client", "request");
        adapter("peers", "resolve");
      }
      break;
    case "createFederatedDeliveryService":
      if (!since("0.2.0"))
        errors.add("Upgrade Federation Delivery for leased batches");
      if (object("inbox")) {
        insist("inbox.durable");
        for (const k of ["tenantId", "deviceId", "localDomain"]) {
          text("inbox." + k);
          const a = get("inbox." + k),
            b = get("journal." + k);
          if (typeof a === "string" && typeof b === "string" && a !== b)
            invalid("inbox." + k);
        }
        for (const k of ["lease", "acknowledge", "assertCurrent", "quarantine"])
          callback("inbox." + k);
      }
      if (get("replayStore") !== absent)
        errors.add("Replace eager replay claims with inbox leases");
      if (object("journal")) {
        insist("journal.durable");
        text("journal.localDomain");
        text("journal.tenantId");
        text("journal.deviceId");
        callback("journal.loadOrCreate");
      }
      if (object("transport")) {
        insist("transport.durableDeduplication");
        callback("transport.send");
      }
      text("localDomain");
      required("directory");

      required("limits");
      required("signatureProvider");
      required("maximumMessagesPerReceive");
      limit("maximumMessagesPerReceive");
      break;

    case "approveAgentExchangeWithPasskey":
      callback("begin");
      callback("verify");
      break;
    case "createAgentExchangeSender":
      if (scoped) guard(false);
      if (scoped && object("agency")) callback("agency.getAction");
      adapter(
        "agency",
        "request",
        "execute",
        "issueLease",
        "inspect",
        "approve",
      );
      adapter("source", "read");
      adapter("e2ee", "seal");
      adapter("keyDirectory", "resolve");
      adapter("transport", "deliver");
      adapter(
        "store",
        "get",
        "getByActionId",
        scoped ? "getReceiptDigest" : "getReceipt",
        "save",
        "saveReceipt",
      );
      if (get("approvalProvider") !== absent)
        adapter("approvalProvider", "begin", "verify");
      callback("allowHighRisk", true);
      if (prod && call.returnLiteral?.("allowHighRisk") === true)
        warnings.add("Replace unconditional approval of high-risk exchanges");
      if (get("allowedProcessingModes") !== absent) {
        const modes = strings("allowedProcessingModes", (s) =>
          ["tool-confined", "model-visible", "endpoint-visible"].includes(s),
        );
        if (
          prod &&
          (modes.has("model-visible") || modes.has("endpoint-visible"))
        )
          warnings.add(
            "Review secret exposure outside tool-confined processing",
          );
      }
      flag("allowInsecureLocalhost");
      limit("maxSecretBytes");
      limit("maxTtlMs");
      break;
    case "createAgentExchangeReceiver":
      adapter("consent", "assertAllows");
      adapter("e2ee", "open");
      if (scoped) guard(true);
      else adapter("replay", "consume");
      adapter("sink", "submit");
      flag("allowInsecureLocalhost");
      limit("maxSecretBytes");
      limit("maxTtlMs");
      break;
    case "createAgentExchangeStandingMandateAuthority": {
      adapter("signer", "sign");
      adapter("verifier", "verify");
      adapter("store", "consume", "register", "revoke");
      flag("allowInsecureLocalhost");
      for (const k of [
        "maxApprovalAgeMs",
        "maxGrants",
        "maxPayloadBytes",
        "requestMaxTtlMs",
        "maxTtlMs",
        "maxUses",
      ])
        limit(k);
      if (get("allowedAlgorithms") !== absent) {
        const algorithms = strings(
          "allowedAlgorithms",
          (s) => !/^none$/i.test(s),
        );
        const signer = call.factory("signer");
        if (
          typeof signer === "object" &&
          signer.from === base + "-mandate-webcrypto" &&
          signer.name === "createWebCryptoMandateJwsSigner" &&
          !algorithms.has("ES256") &&
          !pending.has("allowedAlgorithms")
        )
          errors.add("Include ES256 for the WebCrypto mandate signer");
      }
      break;
    }
    case "createWebCryptoMandateJwsSigner": {
      const id = get("keyId");
      text("keyId");
      if (typeof id === "string" && !/^[A-Za-z0-9._~:-]{1,256}$/.test(id))
        invalid("keyId");
      object("privateKey");
      secret("privateKey");
      break;
    }
    case "createWebCryptoMandateJwsVerifier":
      adapter("keys", "resolve");
      break;
    case "createTokenConfinedBroker": {
      adapter("credentials", "resolve");
      if (since("0.5.0")) {
        guard(true);
        adapter("store", "available", "revoke");
      } else adapter("store", "claim", "complete", "fail");
      if (object("providers")) {
        const rows = call.members?.("providers", "registry");
        if (!rows) pending.add("provider registry");
        else if (!rows.length) errors.add("Register a token-confined provider");
        const names = new Set<string>();
        for (const row of rows ?? []) {
          if (!row.name?.trim() || names.has(row.name))
            invalid("provider registration keys");
          else names.add(row.name);
          const run = row.callback("execute");
          if (run === unknown) pending.add("provider executor");
          else if (run !== true) invalid("provider executor");
        }
      }
      break;
    }
    case "createAgentExchangePermissionManager": {
      adapter("store", "create", "get", "transition", "findReusable");
      adapter("authority", "issue", "revoke");
      const ids = new Set<string>();
      for (const row of list("profiles")) {
        field(row, "id", "profile IDs", ids);
        for (const k of [
          "revision",
          "label",
          "adapterRevision",
          "grant.operation",
          "grant.provider",
          "grant.purpose",
          "grant.risk",
          "grant.secretKind",
        ])
          field(row, k, "profile " + k);
        url(row.literal("grant.origin"), "grant origin", "exact");
        const always = row.literal("allowAlways");
        if (always === unknown) pending.add("allowAlways");
        else if (typeof always !== "boolean") invalid("profile allowAlways");
        const risk = row.literal("grant.risk");
        if (
          always === true &&
          typeof risk === "string" &&
          !["authentication", "routine"].includes(risk)
        )
          errors.add(
            "Restrict saved permissions to routine or authentication profiles",
          );
      }
      break;
    }
    case "createHardenedOAuthAuthorizationClient":
      oauthProfile();
      adapter("sessionStore", "save", "consume");
      callback("fetch", true);
      break;
    case "redeemOAuthGrant":
      oauthProfile();
      adapter("dpop", "createProof");
      callback("execute");
      if (object("grant")) {
        secret("grant.code");
        secret("grant.codeVerifier");
        for (const field of [
          "exchangeId",
          "issuer",
          "code",
          "codeVerifier",
          "expiresAt",
        ])
          required("grant." + field);
      }
      object("request");
      break;
    case "createWebCryptoDpopProofSigner":
      if (get("keyPair") !== absent && object("keyPair")) {
        object("keyPair.privateKey");
        object("keyPair.publicKey");
        secret("keyPair.privateKey");
      }
      callback("randomBytes", true);
      callback("now", true);
      if (prod && get("randomBytes") !== absent)
        warnings.add("Review the custom DPoP random source");
      break;
    case "createPostgresOAuthAuthorizationSessionStore":
    case "createRedisOAuthAuthorizationSessionStore":
      adapter("sealer", "seal", "open");
      if (api.startsWith("createRedis"))
        adapter("client", "putIfAbsent", "take");
      else adapter("client", "query");
      break;
    case "createRedisAgentExchangeMandateStore":
      adapter("client", "eval");
      break;
    case "createPostgresAgentExchangeMandateStore":
      adapter("client", "query");
      break;
    case "createPostgresAgentExchangePermissionStore":
    case "createPostgresExchangeOperations":
      text("tenantId");
      text("callerId");
      adapter("runner", "transaction");
      adapter("codec", "seal", "open");
      callback("authorize");
      if (prod && get("synthetic") === true) invalid("synthetic");
      break;
    case "createWebCryptoExchangeCodec": {
      text("activeKeyId");
      const id = get("activeKeyId");
      if (typeof id === "string" && !/^[A-Za-z0-9_-]{1,80}$/.test(id))
        invalid("activeKeyId");
      if (object("keys"))
        errors.add("Provide a key map with non-exportable keys");
      break;
    }
    case "createPostgresAgentExchangeStores":
    case "createPostgresAgentExchangeReceiptStore":
      if (api === "createPostgresAgentExchangeReceiptStore" && since("0.2.0"))
        adapter("codec", "seal", "open");
      adapter("client", "query");
      text("tenantId");
      break;
    case "createRedisAgentExchangeReceiptStore":
      if (api === "createRedisAgentExchangeReceiptStore" && since("0.2.0"))
        adapter("codec", "seal", "open");
      adapter("client", "get", "eval");
      text("tenantId");
      break;
    case "createMemoryAgentExchangeReceiptStore":
      text("tenantId");
      if (prod) warnings.add("Persist receipts across restarts");
      break;
    case "createWebAuthnAgentExchangeApprovalProvider":
    case "createWebAuthnAgentExchangeMandateApprovalProvider": {
      flag("allowInsecureLocalhost");
      const origin = url(get("origin"), "origin", "origin");
      text("rpId");
      callback("resolveUserId");
      adapter("adapter", "createAuthenticationOptions", "verifyAuthentication");
      adapter("credentialStore", "listCredentialsByUser", "saveCredential");
      const id = get("rpId");
      if (origin && typeof id === "string") {
        const rp = id.toLowerCase();
        if (
          (!rp.includes(".") &&
            !(rp === "localhost" && get("allowInsecureLocalhost") === true)) ||
          !(origin.hostname === rp || origin.hostname.endsWith("." + rp))
        )
          errors.add(
            "Match rpId to the origin host or its relying party domain",
          );
      }
      break;
    }
    case "createAgentExchangeSecureMessagingHandler":
    case "createAgentExchangeSecureMessagingTransport": {
      const handler = api.endsWith("Handler");
      if (since("0.3.0")) {
        if (handler && since("0.4.0")) {
          callback("authorize");
          if (object("ledger")) {
            insist("ledger.durable");
            insist("ledger.protected");
            callback("ledger.execute");
          }
        }
        if (handler) callback("authorizeReceipt");
        if (prod && get("synthetic") === true)
          errors.add("Use protected messaging receipts in production");
        if (get("receipts.protected") === false) invalid("receipts.protected");
      }
      adapter("receipts", handler ? "save" : "get");
      for (const key of [
        "maximumTtlMs",
        "maximumEnvelopeBytes",
        "maximumJwsBytes",
      ])
        limit(key);
      if (handler) {
        callback("authorizeRequest");
        text("localDeviceId");
        adapter("receiver", "receive");
        flag("allowInsecureLocalhost");
        limit("maximumOuterExpirySkewMs");
      } else {
        callback("resolveRoute");
        callback("resolveSignedMandate", true);
        adapter("client", "send");
        limit("pollIntervalMs");
      }
      break;
    }
    case "createAgentExchangeA2aHandler":
      object("agentCard");
      callback("authorize");
      callback("execute");
      limit("maxRequestBytes");
      adapter("taskStore", "get", "save");
      break;
    case "createAgentExchangeA2aClient":
    case "connectAgentExchangeA2a": {
      if (api === "connectAgentExchangeA2a")
        url(get("origin"), "origin", "sandbox");
      else object("agentCard");
      limit("maxResponseBytes");
      limit("timeoutMs");
      callback("prepare", true);
      if (
        get("prepare") === absent &&
        call.sameBinding?.("headers", "preparationHeaders")
      )
        errors.add("Use distinct preparation and execution credentials");
      for (const key of ["headers", "preparationHeaders", "discoveryHeaders"])
        for (const auth of ["authorization", "Authorization"])
          secret(key + "." + auth);
      break;
    }
    case "createEmailVerificationCodeSource": {
      adapter("lookup", "find");
      callback("resolveAccountEmail");
      callback("onFailure", true);
      flag("allowTemporalOnlyCorrelation");
      bounded("clockSkewMs", 30000, 0);
      bounded("maxBodyBytes", 1048576);
      bounded("maxCandidates", 100);
      const selection = get("selection");
      if (selection === unknown) pending.add("selection");
      else if (
        selection !== absent &&
        selection !== "unique" &&
        selection !== "newest"
      )
        invalid("selection");
      bounded(
        "maxLookbackMs",
        selection === "newest" || selection === unknown ? 86400000 : 120000,
        0,
      );
      for (const row of list("profiles")) {
        const mode = row.literal("correlation.mode");
        if (mode === unknown) pending.add("correlation");
        else if (mode === "temporal-only") {
          if (
            get("allowTemporalOnlyCorrelation") !== true &&
            get("allowTemporalOnlyCorrelation") !== unknown
          )
            errors.add(
              "Use challenge correlation or explicitly allow temporal-only matching",
            );
        } else if (mode !== "challenge-text") invalid("correlation mode");
        identifiers(row, "operations");
      }
      break;
    }
    case "createAgentExchangeHttpDestination":
      url(get("endpoint"), "endpoint", "fixed");
      text("id");
      strings("operations");
      bounded("timeoutMs", 30000);
      callback("authorization", true);
      callback("fetcher", true);
      if (typeof call.returnLiteral?.("authorization") === "string")
        errors.add("Resolve destination credentials at runtime");
      break;
    case "createBrowserVerificationDestination":
      adapter("page", "evaluate");
      object("request");
      text("tenantId");
      callback("verifySuccess");
      callback("assertAuthorized");
      if (prod && call.returnLiteral?.("verifySuccess") === true)
        warnings.add(
          "Check authenticated account success instead of returning true",
        );
      if (object("profile")) {
        url(get("profile.origin"), "profile.origin", "exact");
        for (const key of [
          "id",
          "operation",
          "formSelector",
          "codeSelector",
          "submitSelector",
        ])
          text("profile." + key);
        for (const key of ["pathnames", "formActionPathnames"])
          strings(
            "profile." + key,
            (s) => s.startsWith("/") && !/[?#*]/.test(s),
          );
      }
      break;
    case "createExtensionVerificationPage":
      object("api");
      required("tabId");
      limit("tabId", 0);
      url(get("origin"), "origin", "exact");
      break;
    case "createLocalCodeRecipient":
      if (since("0.3.0")) guard(true);
      text("requestId");
      text("accountRef");
      url(get("serviceOrigin"), "serviceOrigin", "exact");
      if (object("requester")) {
        text("requester.subject");
        url(get("requester.authority"), "requester.authority", "exact");
      }
      callback("assertAuthorized");
      adapter("clipboard", "copy");
      break;
    case "discoverVerificationService":
      url(get("origin"), "origin", "public");
      text("accountEmail");
      if (list("messages", true).length > 10)
        errors.add("Limit discovery to ten candidate messages");
      break;
    case "inspectOAuthConformance":
    case "evaluateOAuthProviderConformance":
    case "assertPhishingResistantOAuthProvider":
      if (call.objectLiteral?.("$self")) descriptor();
      else pending.add("provider facts via inspectOAuthConformance");
      break;
    case "inspectSandboxA2aConformance":
    case "evaluateAgentExchangeA2aConformance":
    case "assertAgentExchangeA2aConformance": {
      const ack = get("acknowledgeExecution");
      if (ack === unknown) pending.add("sandbox acknowledgment");
      else if (ack !== "sandbox-only")
        errors.add("Use an explicitly acknowledged isolated A2A sandbox");
      if (prod)
        warnings.add(
          "Keep active A2A conformance out of production execution paths",
        );
      limit("maxResponseBytes");
      callback("a2aHeaders");
      callback("preparationHeaders");
      callback("createRequest");
      if (call.sameBinding?.("a2aHeaders", "preparationHeaders"))
        warnings.add("Check for shared preparation and execution credentials");
      url(get("origin"), "origin", "sandbox");
      limit("timeoutMs");
      break;
    }
  }
  if (api.startsWith("createRedis") && get("keyPrefix") !== absent) {
    text("keyPrefix");
    const prefix = get("keyPrefix");
    if (typeof prefix === "string" && prefix.length > 256) invalid("keyPrefix");
  }
  return finish();
}
