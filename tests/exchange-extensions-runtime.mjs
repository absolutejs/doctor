import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { runDiagnostics } from "@absolutejs/doctor";
const scans = JSON.parse(readFileSync("scans.json", "utf8"));
const issues = [];
for (const { pkg, api, source, expected } of scans) {
  writeFileSync("app.ts", source + 'throw Error("NEVER_EXECUTE")');
  const report = await runDiagnostics({ packages: [pkg], envKeys: [] });
  assert(!JSON.stringify(report).includes("PRIVATE_MARKER"));
  const rows = report.checks.filter(
    (c) => c.source?.from === pkg && c.source.api === api,
  );
  const statuses = rows.map((c) => c.status);
  if (String(statuses) !== String(expected))
    issues.push(
      api +
        " " +
        statuses +
        " " +
        rows.find((r, i) => r.status !== expected[i])?.detail.slice(0, 66),
    );
}
if (issues.length) throw Error(issues.join("\n"));
const load = (name) => import("@absolutejs/agent-exchange-" + name);
for (const { pkg, api } of scans)
  assert(api.split(".")[0] in (await import(pkg)), api);
console.log(scans.length + " packed extension API checks passed");
// Real constructors, local policy rejection and inert storage doubles.
let calls = 0;
const unexpected = () => {
  calls++;
  throw Error("Unexpected external operation");
};
const origin = "https://a.test";
const client = {
  query: unexpected,
  get: unexpected,
  eval: unexpected,
  take: unexpected,
  putIfAbsent: unexpected,
};
const codec = { open: unexpected, seal: unexpected };
const tenantId = "tenant";
const permission = await load("permissions");
assert.equal(
  typeof permission.createPostgresAgentExchangePermissionStore({
    client,
    tenantId,
  }).get,
  "function",
);
assert.throws(
  () =>
    permission.createPostgresAgentExchangePermissionStore({
      client,
      tenantId: "*",
    }),
  /permission scope/,
);
const grant = {
  origin,
  operation: "check",
  provider: "local",
  purpose: "check",
  risk: "routine",
  secretKind: "email-one-time-code",
};
const profile = {
  id: "id",
  revision: "1",
  adapterRevision: "1",
  label: "example",
  grant,
  allowAlways: false,
};
assert.throws(
  () =>
    permission.createAgentExchangePermissionManager({
      profiles: [{ ...profile, label: "*" }],
      store: {},
      authority: {},
    }),
  /permission scope/,
);
const broker = (await load("broker")).createTokenConfinedBroker({
  guard: "synthetic",
  store: { available: unexpected },
  providers: {},
  credentials: { resolve: unexpected },
});
const request = {
  processingMode: "tool-confined",
  maximumUses: 1,
  assurance: { approval: "policy", credential: "bearer", execution: "general" },
  resource: { origin, operation: "check", challengeId: "test" },
  secretKind: "email-one-time-code",
  expiresAt: 1000,
};
await assert.rejects(broker.execute({ request, tenantId }), /broker rejected/);
const { createAgentExchangeDestinationRegistry: registry } =
  await load("destinations");
const adapter = {
  descriptor: { id: "a", origin, secretKinds: ["k"], operations: ["op"] },
  submit: unexpected,
};
assert.throws(
  () =>
    registry([
      adapter,
      { ...adapter, descriptor: { ...adapter.descriptor, id: "b" } },
    ]),
  /unambiguous/,
);
assert.throws(
  () =>
    registry([{ ...adapter, descriptor: { ...adapter.descriptor, id: " a" } }]),
  /descriptor/,
);
const { createBrowserVerificationDestination: browser } = await load("browser");
await assert.rejects(
  browser({
    tenantId,
    profile: { origin, operation: "other" },
    request,
    page: { evaluate: unexpected },
  }),
  /unavailable/,
);
const { createAgentExchangeHttpDestination: http } =
  await load("http-destination");
assert.throws(
  () =>
    http({
      endpoint: origin + "/verify",
      secretField: "bad field",
      fetcher: unexpected,
    }),
  /configuration/,
);
const local = await load("local");
const copy = local.clipboardServiceProfile({
  permission: profile,
  email: { id: "e", operations: ["check"] },
});
assert.notEqual(copy.permission.id, profile.id);
assert.deepEqual(copy.email.operations, [copy.permission.grant.operation]);
const discovery = await load("discovery");
await assert.rejects(
  discovery.discoverVerificationService({
    origin: "https://example.com",
    messages: Array(11).fill({}),
    accountEmail: "a@example.com",
  }),
  /Too many/,
);
const { createEmailVerificationCodeSource: email } = await load("email");
assert.throws(() =>
  email({
    profiles: [{}],
    lookup: { find: unexpected },
    lookupTimeoutMs: 300001,
  }),
);
for (const [pkg, api] of [
  ["mandate-stores", "createRedisAgentExchangeMandateStore"],
  ["oauth-stores", "createRedisOAuthAuthorizationSessionStore"],
  ["secure-messaging-stores", "createRedisAgentExchangeReceiptStore"],
]) {
  const make = (await load(pkg))[api];
  const config = { client, tenantId, codec, sealer: codec };
  assert(make({ ...config, keyPrefix: "x".repeat(256) }));
  for (const keyPrefix of ["", "x".repeat(257)])
    assert.throws(() => make({ ...config, keyPrefix }));
}
const postgres = await load("postgres");
assert.throws(
  () =>
    postgres.createPostgresAgentExchangeStores({
      client,
      tenantId: "a".repeat(513),
    }),
  /identifier/,
);
const { createAgentExchangeSecureMessagingTransport: transport } =
  await load("secure-messaging");
assert.throws(() => transport({ receipts: { get: unexpected } }), /Protected/);
assert.throws(
  () =>
    transport({
      receipts: { protected: true, get: unexpected },
      sendTimeoutMs: 0,
    }),
  /Send timeout/,
);
const { createAgentExchangeA2aClient: a2a } = await load("a2a");
assert.throws(
  () => a2a({ agentCard: { capabilities: {} }, fetch: unexpected }),
  /advertise/,
);
const { createWebAuthnAgentExchangeApprovalProvider: approval } =
  await load("webauthn");
const provider = approval({
  origin,
  rpId: "a.test",
  resolveUserId: unexpected,
  credentialStore: {},
  adapter: {},
});
await assert.rejects(
  provider.begin({
    subject: "user",
    verifierOrigin: origin,
    request: { requester: { subject: "other", authority: origin } },
  }),
  /approval failed/,
);
const { createHardenedOAuthAuthorizationClient: oauth } = await load("oauth");
const auth = oauth({
  profile: {
    issuer: origin,
    resource: origin,
    authorizationEndpoint: origin,
    pushedAuthorizationRequestEndpoint: origin,
    tokenEndpoint: origin,
    redirectUri: origin,
    clientId: "local",
    scopes: ["read"],
    authorizationDetails: {
      type: "access",
      actions: ["read"],
      locations: [origin],
    },
  },
  sessionStore: { save: unexpected, consume: unexpected },
  fetch: unexpected,
});
await assert.rejects(auth.begin(request), /assurance profile/);
const { createWebCryptoMandateJwsSigner: signer } =
  await load("mandate-webcrypto");
const pair = await crypto.subtle.generateKey(
  { name: "ECDSA", namedCurve: "P-256" },
  false,
  ["sign", "verify"],
);
assert.equal(
  typeof signer({ keyId: "local", privateKey: pair.privateKey }).sign,
  "function",
);
assert.throws(
  () => signer({ keyId: "local", privateKey: pair.publicKey }),
  /ES256/,
);
const dpop = await (
  await load("oauth-webcrypto")
).createWebCryptoDpopProofSigner({ keyPair: pair });
await assert.rejects(
  dpop.createProof({ htm: "post", htu: origin }),
  /uppercase/,
);
const { evaluateOAuthProviderConformance: evaluate } = await load(
  "provider-conformance",
);
const { GOOGLE_GMAIL_OAUTH_PROVIDER: gmail } = await load("google");
const { createMicrosoftGraphOAuthProvider: graph } = await load("microsoft");
assert.throws(() => graph("common"), /tenant UUID/);
for (const facts of [gmail, graph("11111111-1111-4111-8111-111111111111")]) {
  const result = evaluate(facts);
  assert.equal(result.eligibleForPhishingResistantProfile, false);
  for (const field of [
    "par",
    "rar",
    "resourceIndicators",
    "senderConstrainedAccessTokens",
  ])
    assert(result.failures.includes(field));
}
assert.throws(
  () => evaluate({ ...gmail, provider: "a".repeat(129) }),
  /bounded/,
);
assert.equal(calls, 0);
console.log("21 extension runtime fixtures passed");
