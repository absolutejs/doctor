import { expect, test } from "bun:test";
import {
  inspectExchange,
  exchangeReport,
  exchangeApis,
} from "../src/exchange.js";
import { visitCalls } from "../src/source.js";
function scan(
  suffix: string,
  api: string,
  options: string,
  prod = true,
  version?: string,
) {
  const from = suffix.startsWith("@")
    ? suffix
    : "@absolutejs/agent-exchange" + (suffix ? "-" + suffix : "");
  const pkg = from.split("/").slice(0, 2).join("/");
  const checks: ReturnType<typeof inspectExchange>[] = [];
  const code =
    "import {" + api + ' as use} from "' + from + '";use(' + options + ")";
  visitCalls("index.ts", code, (call) => {
    const item = inspectExchange(
      call,
      { file: "index.ts", path: "index.ts", id: "1", line: 1, label: "test" },
      pkg,
      prod,
      new Set(),
      version,
    );
    if (item) checks.push(item);
  });
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!;
}
test("Exchange checks are scoped to owned imports and dynamic settings stay unresolved", () => {
  expect(exchangeApis("@absolutejs/agent-exchange-extra")).toHaveLength(0);
  expect(scan("", "createAgentExchangeReceiver", "settings").status).toBe(
    "skip",
  );
  const receiver =
    "{consent:{assertAllows(){}},e2ee:{open(){}},replay:{consume(){}},sink:{submit(){}}}";
  expect(scan("", "createAgentExchangeReceiver", receiver).status).toBe("ok");
  expect(
    scan(
      "",
      "createAgentExchangeReceiver",
      receiver.replace("consume", "PRIVATE_MARKER"),
    ).status,
  ).toBe("fail");
  const sender =
    '{allowHighRisk:()=>true,agency:agency,store:store,transport:transport,source:source,keyDirectory:keys,e2ee:e2ee,allowedProcessingModes:["model-visible"]}';
  const result = scan("", "createAgentExchangeSender", sender);
  expect(result.status).toBe("warn");
  expect(result.detail).toContain("high-risk");
  expect(result.detail).toContain("tool-confined");
  expect(scan("", "createAgentExchangeSender", sender, false).status).toBe(
    "skip",
  );
});
test("permission catalogs reject unsafe saved grants and ambiguous profile IDs", () => {
  const profile =
    '{id:"PRIVATE_MARKER",revision:"1",label:"label",adapterRevision:"2",allowAlways:true,grant:{origin:"https://example.test",operation:"auth",provider:"email",purpose:"login",risk:"routine",secretKind:"code"}}';
  const catalog = (profiles: string) =>
    scan(
      "permissions",
      "createAgentExchangePermissionManager",
      "{profiles:[" + profiles + "],store:db,authority:issuer}",
    );
  expect(catalog(profile).status).toBe("skip");
  expect(catalog(profile + "," + profile).detail).toContain("distinct");
  expect(catalog(profile.replace("routine", "recovery")).status).toBe("fail");
  expect(
    catalog(profile.replace("routine", "recovery").replace("true", "false"))
      .status,
  ).toBe("skip");
  expect(
    catalog(profile.replace("example.test", "example.test/path")).status,
  ).toBe("fail");
  expect(catalog("...external").status).toBe("skip");
});
test("destination routing binds the full tuple without exposing service or operation names", () => {
  const row =
    '{descriptor:{id:"first",origin:"https://example.test",operations:["PRIVATE_MARKER"],secretKinds:["email"]},submit(){}}';
  const other = row.replace("first", "second");
  const registry = (a: string) =>
    scan(
      "destinations",
      "createAgentExchangeDestinationRegistry",
      "[" + a + "]",
    );
  expect(registry(row).status).toBe("ok");
  expect(registry(row + "," + other).status).toBe("fail");
  expect(registry(row + "," + other.replace("email", "sms")).status).toBe("ok");
  expect(registry(row.replace('["email"]', "[]")).status).toBe("fail");
  expect(registry(row.replace("submit", "unknown")).status).toBe("fail");
  expect(registry("...dynamic").status).toBe("skip");
});
test("OAuth uses exact endpoint and collection checks with no secret reflection", () => {
  const profile =
    '{issuer:"https://issuer.test",clientId:"PRIVATE_MARKER",authorizationEndpoint:"https://issuer.test/auth",pushedAuthorizationRequestEndpoint:"https://issuer.test/par",tokenEndpoint:"https://issuer.test/token",redirectUri:"https://client.test/callback",resource:"https://api.test",scopes:["read"],authorizationDetails:{type:"access",actions:["read"],locations:["https://api.test/data"]}}';
  const check = (input: string) =>
    scan(
      "oauth",
      "createHardenedOAuthAuthorizationClient",
      "{profile:" + input + ",sessionStore:{save(){},consume(){}}}",
    );
  expect(check(profile).status).toBe("ok");
  for (const bad of [
    profile.replace(
      "https://issuer.test",
      "https://PRIVATE_MARKER@issuer.test",
    ),
    profile.replace("issuer.test", "issuer.test?debug"),
    profile.replace("https://api.test/data", "http://example.test"),
    profile.replace('["read"]', '["read","bad scope"]'),
    profile.replace("clientId", "clientSecret"),
  ])
    expect(check(bad).status).toBe("fail");
  expect(
    scan(
      "oauth-stores",
      "createRedisOAuthAuthorizationSessionStore",
      "{client:{take(){},putIfAbsent(){}},sealer:{seal(){},open(){}}}",
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "oauth-stores",
      "createRedisOAuthAuthorizationSessionStore",
      "{client:{get(){}},sealer:{}}",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "oauth-stores",
      "createWebCryptoOAuthSessionSealer",
      '"PRIVATE_MARKER"',
    ).status,
  ).toBe("fail");
  expect(
    scan("oauth-webcrypto", "createWebCryptoDpopProofSigner", "").status,
  ).toBe("ok");
  expect(
    scan(
      "oauth-webcrypto",
      "createWebCryptoDpopProofSigner",
      "{randomBytes:()=>new Uint8Array()}",
    ).status,
  ).toBe("warn");
  expect(
    scan(
      "oauth",
      "redeemOAuthGrant",
      '{profile:config,request:req,grant:{code:"PRIVATE_MARKER"},execute(){},dpop:signer}',
    ).detail,
  ).toContain("literal credentials");
});
test("service, browser and credential constraints use their own contracts", () => {
  const browser =
    '{profile:{id:"a",operation:"b",origin:"https://example.test",formSelector:"form",codeSelector:"input",submitSelector:"button",pathnames:["/login"],formActionPathnames:["/submit"]},page:{evaluate(){}},request:req,tenantId:"a",verifySuccess:()=>true,assertAuthorized(){}}';
  const inspect = (s: string) =>
    scan("browser", "createBrowserVerificationDestination", s);
  expect(inspect(browser).status).toBe("warn");
  expect(inspect(browser.replace("/login", "/*")).status).toBe("fail");
  expect(inspect(browser.replace("assertAuthorized", "foo")).status).toBe(
    "fail",
  );
  const approval =
    '{adapter:sdk,credentialStore:db,resolveUserId:()=>uid,origin:"https://login.example.test",rpId:"example.test"}';
  const passkey = (s: string) =>
    scan("webauthn", "createWebAuthnAgentExchangeApprovalProvider", s);
  expect(passkey(approval).status).toBe("skip");
  expect(
    passkey(approval.replace("login.example", "loginexample")).status,
  ).toBe("fail");
  expect(
    scan("microsoft", "createMicrosoftGraphOAuthProvider", '"common"').status,
  ).toBe("fail");
  expect(
    scan(
      "microsoft",
      "createMicrosoftGraphOAuthProvider",
      '"6756f6d7-8e09-4ef9-b445-ed07092748ac"',
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "http-destination",
      "createAgentExchangeHttpDestination",
      '{endpoint:"https://example.test?token=PRIVATE_MARKER",operations:["login"],id:"a",authorization:()=>"PRIVATE_MARKER"}',
    ).status,
  ).toBe("fail");
});
test("email selection bounds, temporal opt-in and discovery caps", () => {
  const input =
    '{lookup:{find(){}},resolveAccountEmail(){},maxLookbackMs:120000,clockSkewMs:0,profiles:[{correlation:{mode:"challenge-text"},operations:["verify"]}]}';
  const email = (x: string) =>
    scan("email", "createEmailVerificationCodeSource", x);
  expect(email(input).status).toBe("ok");
  expect(email(input.replace("120000", "120001")).status).toBe("fail");
  expect(
    email(input.replace("120000", "86400000,selection:'newest'")).status,
  ).toBe("ok");
  expect(email(input.replace("challenge-text", "temporal-only")).status).toBe(
    "fail",
  );
  expect(
    scan(
      "discovery",
      "discoverVerificationService",
      '{origin:"https://example.test",accountEmail:"PRIVATE_MARKER",messages:[' +
        "{},".repeat(11) +
        "]}",
    ).status,
  ).toBe("fail");
});
test("active A2A scenarios require the sandbox acknowledgment, reports require all eight outcomes", () => {
  const target =
    '{origin:"http://127.0.0.1:3020",acknowledgeExecution:"sandbox-only",a2aHeaders(){},preparationHeaders(){},createRequest(){}}';
  const inspect = (s: string) =>
    scan("provider-conformance", "inspectSandboxA2aConformance", s, false);
  expect(inspect(target).status).toBe("ok");
  expect(inspect(target.replace("sandbox-only", "production")).status).toBe(
    "fail",
  );
  const data = {
    kind: "exchange-conformance",
    contract: 1,
    package: "@absolutejs/agent-exchange-provider-conformance",
    observedAt: Date.now(),
    profile: "a2a",
    checks: {
      "authentication-before-parsing": true,
      "credential-separation": true,
      discovery: true,
      negotiation: true,
      "prepared-execution": true,
      profile: true,
      "replay-convergence": true,
      "task-redaction": true,
    },
  };
  expect(exchangeReport(data)?.status).toBe("ok");
  expect(
    exchangeReport({ ...data, checks: { ...data.checks, profile: false } })
      ?.status,
  ).toBe("fail");
  expect(
    exchangeReport({ ...data, checks: { ...data.checks, extra: true } }),
  ).toBeUndefined();
  expect(
    exchangeReport({ ...data, checks: { ...data.checks, profile: 1 } }),
  ).toBeUndefined();
});

test("Agent Exchange checks independent preparation and delivery grants", () => {
  const args =
    '{origin:"https://example.test",allowedOrigins:["https://example.test"],scope:{tenantId:"t",callerId:"c"},timeoutMs:-1,authorizeWrite(){},preparationEndpoint:"https://other.test/prepare"}';
  const row = scan("a2a", "connectAgentExchangeA2a", args);
  expect(row.status).toBe("fail");
  expect(row.detail).toContain("authorizePreparation");
  expect(row.detail).toContain("allowedOrigins");
  expect(row.detail).toContain("timeoutMs");
  expect(scan("a2a", "createAgentExchangeA2aHandler", "{}").status).toBe(
    "fail",
  );
});
test("current Exchange requires live scoped execution in production", () => {
  const receiver =
    "{consent:{assertAllows(){}},e2ee:{open(){}},sink:{submit(){}},guard:'synthetic'}";
  expect(
    scan("", "createAgentExchangeReceiver", receiver, true, "0.8.0").status,
  ).toBe("fail");
  expect(
    scan("", "createAgentExchangeReceiver", receiver, false, "0.8.0").status,
  ).toBe("ok");
  const live = receiver.replace(
    "'synthetic'",
    "{tenantId:'t',callerId:'u',authorize(){},projectReference:'omit'},ledger:{durable:true,execute(){}}",
  );
  expect(
    scan("", "createAgentExchangeReceiver", live, true, "0.8.0").status,
  ).toBe("ok");
  expect(
    scan(
      "",
      "createAgentExchangeReceiver",
      live.replace("true", "false"),
      true,
      "0.8.0",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "",
      "createAgentExchangeReceiver",
      live.replace("durable:true,", ""),
      true,
      "0.8.0",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "secure-messaging-stores",
      "createPostgresAgentExchangeReceiptStore",
      "{client:{query(){}},tenantId:'t'}",
      true,
      "0.2.0",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "secure-messaging",
      "createAgentExchangeSecureMessagingHandler",
      "{synthetic:true}",
      true,
      "0.3.0",
    ).detail,
  ).toContain("authorizeReceipt");
});

test("checks PostgreSQL operations and key configuration without loading authority or keys", () => {
  const run = (s: string) =>
    scan("postgres", "createPostgresExchangeOperations", s, true, "0.4.0");
  const valid =
    "{tenantId:'real',callerId:'verified',authorize(){},runner:{transaction(){}},codec:{seal(){},open(){}}}";
  expect(run(valid).status).toBe("ok");
  for (const part of [
    "authorize(){},",
    "callerId:'verified',",
    "transaction(){}",
    "open(){}",
    "seal(){},",
  ]) {
    expect(run(valid.replace(part, "")).status).toBe("fail");
  }
  expect(
    scan(
      "postgres",
      "createWebCryptoExchangeCodec",
      "{activeKeyId:'bad.key',keys:'private-material'}",
      true,
      "0.4.0",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "postgres",
      "createWebCryptoExchangeCodec",
      "{activeKeyId:'a',keys:{}}",
      true,
      "0.4.0",
    ).status,
  ).toBe("fail");
  expect(run("{tenantId:'secret-sentinel'}").detail).not.toContain(
    "secret-sentinel",
  );
});

test("messaging distinguishes dynamic guards, missing grants and unsafe storage", () => {
  const root = "@absolutejs/secure-messaging";
  const check = (suffix: string, api: string, args: string) =>
    scan(root + suffix, api, args, true, "0.11.0");
  expect(check("", "createSecureMessagingClient", "settings").status).toBe(
    "skip",
  );
  const client = check(
    "",
    "createSecureMessagingClient",
    "{delivery:{durableDeduplication:false}}",
  );
  expect(client.status).toBe("fail");
  expect(client.detail).toContain("deliveryGuard");
  expect(client.detail).toContain("lifecycle");
  const live =
    "{deliveryGuard:{tenantId:'t',authorize(){},review(){}},delivery:{durableDeduplication:true,send(){},receive(){},acknowledge(){}},store:{getDispatch(){},changeDispatch(){},commit(){},listOutbox(){}},membershipPolicy:{authorize(){},reviewInvitation(){}},deviceCredential:{},enrollmentRevision:1,keyPackageDirectory:{continuity:{read(){},change(){},consumeInvitation(){}},durability:'durable',lookup(){},claim(){},check(){},finish(){},recheck(){},publish(){},dispatch(){}},policy:{},lifecycle:{authorize(){},verifyRejoin(){},review(){}}}";
  expect(check("", "createSecureMessagingClient", live).status).toBe("ok");
  expect(
    check(
      "",
      "createSecureMessagingClient",
      live.replace("verifyRejoin(){},", ""),
    ).status,
  ).toBe("fail");
  expect(
    scan(root, "createSecureMessagingClient", live, true, "0.8.0").status,
  ).toBe("fail");
  expect(client.detail).toContain("durableDeduplication");
  expect(
    check(
      "-postgres/ledger",
      "createPostgresMessagingLedger",
      "{tenantId:'t',deviceId:'d',runner:{transaction(){}},codec:{open(){},seal(){}}}",
    ).status,
  ).toBe("ok");
  expect(
    check(
      "-redis",
      "createRedisSecureMessagingStore",
      "{tenantId:'t',deviceId:'d',client:db,durability:{mode:'memory'}}",
    ).status,
  ).toBe("fail");
  expect(
    check("-federation-delivery", "createFederatedDeliveryService", "{}")
      .detail,
  ).toContain("journal");
  expect(
    scan(
      "secure-messaging",
      "createAgentExchangeSecureMessagingHandler",
      "{}",
      true,
      "0.4.0",
    ).detail,
  ).toContain("ledger");
});
test("Federation flags stale imports, mismatched device scopes and incomplete authorities", () => {
  const base = "@absolutejs/secure-messaging-federation";
  const result = scan(
    base + "-delivery",
    "createFederatedDeliveryService",
    '{inbox:{deviceId:"a"},journal:{deviceId:"b"},replayStore:old}',
    true,
    "0.2.0",
  );
  expect(result.detail).toContain("inbox.deviceId");
  expect(result.detail).toContain("replay");
  expect(
    scan(
      base,
      "createPostgresFederationStore",
      "{leaseMs:300001,authority:{}}",
      true,
      "0.2.0",
    ).detail,
  ).toContain("authority.review");
  expect(
    scan(
      base + "-https",
      "acceptFederationHttpsRequest",
      "{inbox:{durable:false}}",
      true,
      "0.1.0",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      base + "-https",
      "createHttpsFederationTransportAdapter",
      "config",
      true,
      "0.1.0",
    ).status,
  ).toBe("skip");
  expect(
    scan(
      base + "-webcrypto",
      "createWebCryptoFederationSignatureProvider",
      "{privateKey:'secret-value'}",
    ).detail,
  ).not.toContain("secret-value");
  expect(scan(base + "-mimi", "createMimiDraftProfile", "{}").status).toBe(
    "fail",
  );
});

test("messaging enrollment requires verified authority and durable storage", () => {
  const root = "@absolutejs/secure-messaging";
  const check = (args: string) =>
    scan(root, "createMessagingDirectory", args, true, "0.11.0");
  const valid =
    "{recovery:{independent:true,verifyContinuity(){}},tenantId:'tenant',actor:{deviceId:'d',identityId:'u',revision:1},store:{transaction(){},durability:'durable'},authority:{authorize(){},approve(){},verifyEnrollment(){},verifyPackage(){}}}";
  expect(check(valid).status).toBe("ok");
  for (const bad of [
    valid.replace("independent:true", "independent:false"),
    valid.replace("verifyContinuity(){}", "other(){}"),
    valid.replace("verifyEnrollment(){},", ""),
    valid.replace("revision:1", "revision:0"),
    valid.replace("durable", "synthetic"),
    valid.replace("tenantId", "synthetic:true,tenantId"),
  ])
    expect(check(bad).status).toBe("fail");
  expect(
    scan(
      root + "-postgres",
      "createPostgresEnrollmentStore",
      "{client:{transaction(){}},durability:'local-wal'}",
      true,
      "0.5.0",
    ).status,
  ).toBe("ok");
  expect(
    scan(
      root + "-postgres",
      "createPostgresEnrollmentStore",
      "{client:{transaction(){}},durability:'memory'}",
      true,
      "0.5.0",
    ).status,
  ).toBe("fail");
});
test("Secure Transfer requires live scoped access and protected resumable sources", () => {
  const pkg = "@absolutejs/secure-transfer";
  const client = (options: string, version = "0.5.0") =>
    scan(pkg, "createSecureTransferClient", options, true, version).status;
  const options = `{cryptoProvider:provider,store:objects,policy:policy,revocations:denials,access:{actor:{tenantId:"t",identityId:"i",deviceId:"d",enrollmentRevision:1},store:ledger,protector:keys,verifyStopped:async()=>proof,authorize:async()=>permission},resumable:{store:receipts,protector:keys,leaseDurationMs:100,verifySource:async()=>verified,createSha256:()=>hasher}}`;
  expect(client(options)).toBe("ok");
  expect(client("settings")).toBe("skip");
  expect(client(options, "0.3.6")).toBe("fail");
  for (const change of [
    options.replace("verifyStopped:", "missing:"),
    options.replace("Revision:1", "Revision:0"),
    options.replace("authorize:", "synthetic:true,authorize:"),
    options.replace("verifySource:", "missing:"),
    options.replace("authorize:", "missing:"),
    options.replace("policy:policy", "policy:{maximumTtlMs:99}"),
  ])
    expect(client(change)).toBe("fail");
  expect(scan(pkg, "createSyntheticAttachmentStore", "").status).toBe("fail");
  expect(
    scan(
      pkg,
      "createPostgresAttachmentStore",
      '{client:{transaction:()=>db},durability:"local-wal"}',
    ).status,
  ).toBe("ok");
  expect(
    scan(pkg, "createPostgresAttachmentStore", '{client:{},durability:"off"}')
      .status,
  ).toBe("fail");
  expect(
    scan(pkg + "-local", "localProtectedReceiptStore", '{root:""}').status,
  ).toBe("fail");
  expect(
    scan(pkg + "-s3", "s3SecureTransferStore", '{bucket:"bucket",client:{}}')
      .status,
  ).toBe("fail");
  expect(
    scan(
      pkg + "-webcrypto",
      "createSecureTransferWebcryptoReceiptProtector",
      '{key:"PRIVATE_MARKER"}',
    ).status,
  ).toBe("fail");
});

test("offline transfer cutover checks flags and nested tenant and user limits", () => {
  const check = (args: string) =>
    scan(
      "@absolutejs/secure-transfer",
      "initializeTransferCapacity",
      args,
      true,
      "0.5.0",
    ).status;
  const config =
    'ledger,{tenantId:"t",reviewer:"operator",evidence:"PRIVATE_MARKER",inventoryComplete:true,writersStopped:true,inventory:[],policy:{inactivityMs:200,cleanupLeaseMs:50,tenant:{bytes:99,records:9,uploads:2},user:{bytes:33,records:3,uploads:1}}}';
  expect(check(config)).toBe("ok");
  expect(check("ledger,settings")).toBe("skip");
  for (const bad of [
    config.replace("uploads:1", "uploads:3"),
    config.replace("bytes:99", "bytes:0"),
    config.replace("writersStopped:true", "writersStopped:false"),
    config.replace("inventory:[]", "other:[]"),
    config.replace("inactivityMs:200", "inactivityMs:-1"),
  ])
    expect(check(bad)).toBe("fail");
});
test("transfer workers require current storage contracts and bounded settings", () => {
  const local = (version: string) =>
    scan(
      "@absolutejs/secure-transfer-local",
      "localProtectedReceiptStore",
      '{root:"/volume"}',
      true,
      version,
    );
  expect(local("0.3.1").status).toBe("fail");
  expect(local("0.4.0").status).toBe("ok");
  const s3 = (n: number) =>
    scan(
      "@absolutejs/secure-transfer-s3",
      "s3SecureTransferStore",
      `{client:{send:async()=>result},bucket:"b",maximumConditionalRetries:${n}}`,
      true,
      "0.4.0",
    );
  expect(s3(0).status).toBe("ok");
  expect(s3(11).status).toBe("fail");
});

test("messaging checkpoint setup requires separate pinned clusters and review", () => {
  const pkg = "@absolutejs/secure-messaging-postgres";
  const db = "client:{transaction(){}},clusterId:'101',durability:'local-wal'";
  const run = (api: string, args: string, v = "0.5.2") =>
    scan(pkg, api, args, true, v).status;
  const setup = "{enrollment:{" + db + "},checkpoints:{" + db + "}}";
  expect(run("provisionMessagingRecovery", setup)).toBe("fail");
  expect(run("provisionMessagingRecovery", setup.replace("101", "202"))).toBe(
    "ok",
  );
  expect(run("createPostgresMessagingCheckpoints", "{" + db + "}")).toBe("ok");
  const api = "createCheckpointedEnrollmentStore";
  const valid =
    "{" +
    db +
    ",checkpoints:{independent:true,clusterId:'202',read(){},compareAndSet(){}},maxEntries:300,maxBytes:20000,verifyReview(){},verifyContinuity(){}}";
  expect(run(api, valid)).toBe("ok");
  expect(run(api, valid, "0.5.1")).toBe("fail");
  for (const bad of [
    valid.replace("202", "101"),
    valid.replace("true", "false"),
    valid.replace("300", "100001"),
    valid.replace("20000", "0"),
    valid.replace("verifyReview(){},", ""),
    valid.replace("verifyContinuity", "unknown"),
    valid.replace("compareAndSet", "write"),
    valid.replace("maxBytes:20000,", ""),
  ])
    expect(run(api, bad)).toBe("fail");
});
