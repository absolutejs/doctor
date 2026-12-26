import type { factoryReview } from "./factoryReview.js";
import { absent, unknown, type ImportedCall } from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
function check(
  version: string,
  name: string,
  inspect: (r: Review, c: ImportedCall) => void,
  ...methods: string[]
) {
  return { version, names: [name], inspect, methods };
}
export const extensionRules = {
  "agent-exchange-permissions": {
    ...check("0.3.3", "createAgentExchangePermissionManager", permissions),
    names: [
      "createAgentExchangePermissionManager",
      "createPostgresAgentExchangePermissionStore",
    ],
  },
  "agent-exchange-broker": check(
    "0.5.1",
    "createTokenConfinedBroker",
    broker,
    "execute",
  ),
  "agent-exchange-destinations": check(
    "0.4.3",
    "createAgentExchangeDestinationRegistry",
    destinations,
    "submit",
  ),
  "agent-exchange-browser": check(
    "0.3.6",
    "createBrowserVerificationDestination",
    browser,
  ),
  "agent-exchange-http-destination": check(
    "0.3.4",
    "createAgentExchangeHttpDestination",
    httpDestination,
  ),
  "agent-exchange-local": check("0.3.1", "clipboardServiceProfile", clipboard),
  "agent-exchange-discovery": check(
    "0.1.6",
    "discoverVerificationService",
    discovery,
  ),
  "agent-exchange-email": check(
    "0.7.4",
    "createEmailVerificationCodeSource",
    email,
  ),
  "agent-exchange-mandate-stores": check(
    "0.3.1",
    "createRedisAgentExchangeMandateStore",
    mandateStore,
  ),
  "agent-exchange-oauth-stores": check(
    "0.2.3",
    "createRedisOAuthAuthorizationSessionStore",
    sessionStore,
  ),
  "agent-exchange-secure-messaging-stores": check(
    "0.3.0",
    "createRedisAgentExchangeReceiptStore",
    receiptStore,
  ),
  "agent-exchange-postgres": check(
    "0.4.0",
    "createPostgresAgentExchangeStores",
    postgres,
  ),
  "agent-exchange-secure-messaging": check(
    "0.4.3",
    "createAgentExchangeSecureMessagingTransport",
    messaging,
  ),
  "agent-exchange-a2a": check("0.4.3", "createAgentExchangeA2aClient", a2a),
  "agent-exchange-webauthn": check(
    "0.7.3",
    "createWebAuthnAgentExchangeApprovalProvider",
    webauthn,
    "begin",
  ),
  "agent-exchange-oauth": check(
    "0.4.4",
    "createHardenedOAuthAuthorizationClient",
    oauth,
    "begin",
  ),
  "agent-exchange-mandate-webcrypto": check(
    "0.3.3",
    "createWebCryptoMandateJwsSigner",
    mandateSigner,
  ),
  "agent-exchange-oauth-webcrypto": check(
    "0.2.6",
    "createWebCryptoDpopProofSigner",
    proofSigner,
    "createProof",
  ),
  "agent-exchange-provider-conformance": check(
    "0.4.4",
    "evaluateOAuthProviderConformance",
    conformance,
  ),
  "agent-exchange-google": check(
    "0.2.3",
    "GOOGLE_GMAIL_OAUTH_PROVIDER",
    google,
  ),
  "agent-exchange-microsoft": check(
    "0.2.3",
    "createMicrosoftGraphOAuthProvider",
    microsoft,
  ),
};
function identifier(r: Review, key: string, value: Value, max = 512) {
  if (value === unknown) r.pending.add(key);
  else if (
    typeof value !== "string" ||
    !value.trim() ||
    Buffer.byteLength(value) > max
  )
    r.errors.add("Invalid " + key);
}
function oneOf(r: Review, key: string, ...choices: Value[]) {
  const value = r.get(key);
  if (value === unknown) r.pending.add(key);
  else if (!choices.includes(value))
    r.errors.add("Unsupported or missing " + key);
}
function same(r: Review, key: string, other: Value) {
  const value = r.get(key);
  if (value === unknown || other === unknown) r.pending.add(key);
  else if (typeof value !== "string" || !value || value !== other)
    r.errors.add("Mismatched " + key);
}
function permissionText(r: Review, v: Value) {
  if (v === unknown) r.pending.add("permission scope");
  else if (
    typeof v !== "string" ||
    !v.trim() ||
    v.length > 2048 ||
    v.includes("*")
  )
    r.errors.add("Use bounded permission fields without wildcards");
}
function permissions(r: Review, c: ImportedCall) {
  if (
    c.name === "createAgentExchangePermissionManager" &&
    c.objectLiteral?.("store")
  )
    r.callback("store.list");
  if (c.name === "createPostgresAgentExchangePermissionStore") {
    permissionText(r, r.get("tenantId"));
    if (r.object("client")) r.callback("client.query");
    return;
  }
  r.callback("now", true);
  for (const profile of c.members?.("profiles", "list") ?? [])
    for (const key of [
      "id",
      "revision",
      "label",
      "adapterRevision",
      "grant.origin",
      "grant.operation",
      "grant.provider",
      "grant.purpose",
      "grant.risk",
      "grant.secretKind",
    ])
      permissionText(r, profile.literal(key));
}
function confined(r: Review) {
  oneOf(r, "request.maximumUses", 1);
  oneOf(r, "request.processingMode", "tool-confined");
  oneOf(
    r,
    "request.assurance.approval",
    "standing-mandate",
    "webauthn-verifier-bound",
  );
  oneOf(r, "request.assurance.execution", "purpose-bound");
  oneOf(r, "request.assurance.credential", "token-confined-broker");
}
function broker(r: Review, c: ImportedCall) {
  if (!c.method) {
    r.callback("now", true);
    return;
  }
  confined(r);
  for (const key of [
    "tenantId",
    "request.exchangeId",
    "request.requester.subject",
    "request.resource.operation",
    "request.resource.provider",
    "request.resource.accountRef",
  ])
    identifier(r, key, r.get(key));
  if (r.get("request.assurance.approval") === "standing-mandate")
    identifier(r, "request.mandateId", r.get("request.mandateId"));
  const tenant = c.receiverLiteral?.("guard.tenantId");
  if (typeof tenant === "string") same(r, "tenantId", tenant);
}
function destinations(r: Review, c: ImportedCall) {
  function id(v: Value) {
    identifier(r, "destination identifier", v);
    if (typeof v === "string" && (v.trim() !== v || /[\x00-\x1f\x7f]/.test(v)))
      r.errors.add(
        "Remove surrounding whitespace and control characters from destination identifiers",
      );
  }
  if (!c.method) {
    const rows = c.members?.("$self", "list");
    if (!rows) r.pending.add("destination registry");
    for (const row of rows ?? []) {
      id(row.literal("descriptor.id"));
      for (const key of ["descriptor.operations", "descriptor.secretKinds"])
        for (const value of row.list?.(key) ?? []) id(value);
    }
    return;
  }
  confined(r);
  for (const key of [
    "tenantId",
    "request.secretKind",
    "request.resource.operation",
  ])
    id(r.get(key));
  const origin = r.get("request.resource.origin");
  if (origin === unknown) r.pending.add("destination origin");
  else if (
    typeof origin !== "string" ||
    !origin.startsWith("https://") ||
    URL.parse(origin)?.origin !== origin
  )
    r.errors.add("Use an exact HTTPS destination origin");
  const rows = c.receiverMembers?.("$self");
  if (!rows) {
    r.pending.add("destination routes");
    return;
  }
  let unresolved = false;
  for (const row of rows) {
    const host = row.literal("descriptor.origin"),
      ops = row.list?.("descriptor.operations"),
      kinds = row.list?.("descriptor.secretKinds");
    if (
      host === unknown ||
      !ops ||
      !kinds ||
      ops.includes(unknown) ||
      kinds.includes(unknown)
    ) {
      unresolved = true;
      continue;
    }
    if (
      host === origin &&
      ops.includes(r.get("request.resource.operation")) &&
      kinds.includes(r.get("request.secretKind"))
    )
      return;
  }
  if (unresolved) r.pending.add("destination routes");
  else if (!r.pending.size) r.errors.add("No matching destination route");
}
function browser(r: Review) {
  r.callback("now", true);
  confined(r);
  oneOf(r, "request.secretKind", "email-one-time-code");
  r.text("request.resource.challengeId");
  for (const key of ["origin", "operation"])
    same(r, "request.resource." + key, r.get("profile." + key));
}
function httpDestination(r: Review) {
  for (const key of ["challengeField", "secretField", "reference"]) {
    const v = r.get(key);
    if (v === absent) continue;
    if (v === unknown) r.pending.add(key);
    else if (
      typeof v !== "string" ||
      !v.length ||
      (key === "reference"
        ? v.length > 512
        : !/^[A-Za-z][A-Za-z0-9_.-]{0,127}$/.test(v))
    )
      r.errors.add("Invalid " + key);
  }
}
function clipboard(r: Review, c: ImportedCall) {
  for (const key of [
    "permission.id",
    "permission.label",
    "permission.revision",
    "permission.adapterRevision",
    "permission.grant.operation",
    "permission.grant.purpose",
    "email.id",
  ])
    r.text(key);
  const ops = c.members?.("email.operations", "list");
  if (!ops && r.get("email.operations") === unknown)
    r.pending.add("email operations");
  else if (!ops?.length) r.errors.add("Supply email operations");
  for (const op of ops ?? [])
    identifier(r, "email operation", op.literal("$self"));
}
function discovery(r: Review) {
  const address = r.get("accountEmail");
  if (address === unknown) r.pending.add("mailbox");
  else if (
    typeof address !== "string" ||
    !/^\S+@[^@\s]+$/.test(address) ||
    address.split("@").length !== 2
  )
    r.errors.add("Provide a mailbox address");
  r.limit("now", 0);
}
function email(r: Review) {
  r.callback("now", true);
  r.limit("lookupTimeoutMs");
  const timeout = r.get("lookupTimeoutMs");
  if (typeof timeout === "number" && timeout > 300000)
    r.errors.add("Limit email lookup to five minutes");
}
function prefix(r: Review) {
  const v = r.get("keyPrefix");
  if (v === unknown) r.pending.add("keyPrefix");
  else if (
    v !== absent &&
    (typeof v !== "string" || !v.length || v.length > 256)
  )
    r.errors.add("Use a Redis prefix of 1 to 256 characters");
}
function mandateStore(r: Review) {
  prefix(r);
  if (r.object("client")) r.callback("client.eval");
}
function sessionStore(r: Review) {
  prefix(r);
  r.callback("now", true);
  if (r.object("sealer")) {
    r.callback("sealer.seal");
    r.callback("sealer.open");
  }
}
function receiptStore(r: Review) {
  prefix(r);
  identifier(r, "tenantId", r.get("tenantId"));
  if (r.object("codec")) {
    r.callback("codec.seal");
    r.callback("codec.open");
  }
}
function postgres(r: Review) {
  r.callback("now", true);
  const tenant = r.get("tenantId");
  r.text("tenantId");
  if (typeof tenant === "string" && tenant.length > 512)
    r.errors.add("Limit tenantId to 512 characters");
}
function messaging(r: Review) {
  r.limit("sendTimeoutMs");
  r.callback("sleep", true);
  r.callback("now", true);
  const synthetic = r.get("synthetic");
  if (synthetic === unknown) r.pending.add("synthetic");
  else if (synthetic !== true) oneOf(r, "receipts.protected", true);
}
function a2a(r: Review, c: ImportedCall) {
  const extensions = c.members?.("agentCard.capabilities.extensions", "list");
  if (extensions) {
    const uris = extensions.map((e) => e.literal("uri"));
    if (
      !uris.includes(
        "https://github.com/absolutejs/agent-exchange/extensions/a2a/v1",
      )
    ) {
      if (uris.includes(unknown)) r.pending.add("extension URI");
      else r.errors.add("Advertise the Agent Exchange A2A extension");
    }
  } else if (r.get("agentCard.capabilities.extensions") === unknown)
    r.pending.add("agent card extensions");
  else r.errors.add("Provide Agent Exchange card extensions");
  r.callback("fetch", true);
  r.callback("authorizeWrite");
  if (c.returnLiteral?.("authorizeWrite") === true)
    r.errors.add("Return a scoped write grant");
}
function webauthn(r: Review, c: ImportedCall) {
  if (!c.method) {
    r.callback("now", true);
    return;
  }
  same(r, "subject", r.get("request.requester.subject"));
  same(r, "verifierOrigin", r.get("request.requester.authority"));
  const origin = c.receiverLiteral?.("origin");
  if (typeof origin === "string")
    same(r, "verifierOrigin", URL.parse(origin)?.origin ?? absent);
  r.text("challenge");
}
function oauth(r: Review, c: ImportedCall) {
  if (!c.method) {
    r.callback("now", true);
    return;
  }
  oneOf(r, "assurance.approval", "webauthn-verifier-bound");
  oneOf(r, "assurance.credential", "sender-constrained");
  oneOf(r, "assurance.execution", "purpose-bound");
  const resource = c.receiverLiteral?.("profile.resource");
  if (typeof resource === "string")
    same(r, "resource.origin", URL.parse(resource)?.origin ?? absent);
  else r.pending.add("profile resource");
}
function signingKey(r: Review, c: ImportedCall, path: string) {
  if (!c.objectLiteral?.(path)) {
    r.pending.add("signing key");
    return;
  }
  oneOf(r, path + ".type", "private");
  oneOf(r, path + ".extractable", false);
  oneOf(r, path + ".algorithm.name", "ECDSA");
  oneOf(r, path + ".algorithm.namedCurve", "P-256");
  const usages = c
    .members?.(path + ".usages", "list")
    ?.map((v) => v.literal("$self"));
  if (
    (!usages && r.get(path + ".usages") === unknown) ||
    usages?.includes(unknown)
  )
    r.pending.add("key usages");
  else if (!usages?.includes("sign")) r.errors.add("Require signing usage");
  r.pending.add("Verify the actual CryptoKey at runtime");
}
function mandateSigner(r: Review, c: ImportedCall) {
  signingKey(r, c, "privateKey");
}
function proofSigner(r: Review, c: ImportedCall) {
  if (!c.method) {
    if (r.get("keyPair") !== absent) signingKey(r, c, "keyPair.privateKey");
    return;
  }
  const method = r.get("htm"),
    nonce = r.get("nonce");
  const target = r.get("htu");
  if (target === unknown) r.pending.add("htu");
  else {
    const url = typeof target === "string" ? URL.parse(target) : null;
    if (!url || url.protocol !== "https:" || url.username || url.password)
      r.errors.add("Use an HTTPS proof target without credentials");
  }
  if (method === unknown) r.pending.add("htm");
  else if (typeof method !== "string" || !/^[A-Z]+$/.test(method))
    r.errors.add("Use an uppercase HTTP method");
  if (nonce === unknown) r.pending.add("nonce");
  else if (
    nonce !== absent &&
    (typeof nonce !== "string" || !nonce.length || nonce.length > 1024)
  )
    r.errors.add("Invalid nonce length");
}
function conformance(r: Review) {
  r.text("provider");
  const id = r.get("provider");
  if (typeof id === "string" && id.length > 128)
    r.errors.add("Limit the provider identifier to 128 characters");
}
function google(r: Review, c: ImportedCall) {
  if (!c.asValue) r.errors.add("Use the Gmail descriptor as a value");
  else
    r.warnings.add(
      "The pinned Gmail descriptor lacks pushed authorization, rich authorization requests, resource indicators and sender-constrained access tokens",
    );
}
function microsoft(r: Review) {
  const tenant = r.get("$self");
  if (tenant === unknown) r.pending.add("tenant");
  else if (
    typeof tenant !== "string" ||
    !/^[\da-f]{8}-[\da-f]{4}-[1-5][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      tenant,
    )
  )
    r.errors.add("Supply an exact Graph tenant UUID");
  else if (r.prod)
    r.warnings.add(
      "The pinned Graph descriptor lacks pushed authorization, rich authorization requests and resource indicators",
    );
}
