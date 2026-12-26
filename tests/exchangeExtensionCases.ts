import { actionApis, actionMethods } from "../src/agentExecution.js";
import inventory from "../docs/census-exports.json";
const confined =
  '{approval:"webauthn-verifier-bound",credential:"token-confined-broker",execution:"purpose-bound"}';
const request = `{exchangeId:"e",requester:{subject:"u"},resource:{origin:"https://a.test",operation:"check",provider:"a",accountRef:"account",challengeId:"c"},secretKind:"email-one-time-code",processingMode:"tool-confined",maximumUses:1,assurance:${confined},expiresAt:1000}`;
const profile =
  '{issuer:"https://a.test",resource:"https://a.test/api",clientId:"a",scopes:["read"],authorizationDetails:{type:"access",actions:["read"],locations:["https://a.test"]},authorizationEndpoint:"https://a.test/start",pushedAuthorizationRequestEndpoint:"https://a.test/par",redirectUri:"https://a.test/end",tokenEndpoint:"https://a.test/token"}';
const registry =
  '[{descriptor:{id:"a",operations:["check"],secretKinds:["email-one-time-code"],origin:"https://a.test"},submit(){}}]';
const credentials =
  '{type:"private",extractable:false,algorithm:{name:"ECDSA",namedCurve:"P-256"},usages:["sign"]}';
const specs: Record<string, [string, string, string]> = {
  createAgentExchangePermissionManager: [
    '{profiles:[{id:"p",label:"Check",revision:"1",adapterRevision:"2",allowAlways:false,grant:{origin:"https://a.test",operation:"check",provider:"a",purpose:"read",risk:"routine",secretKind:"kind"}}],store:{get(){},create(){},transition(){},findReusable(){},list(){}},authority:{issue(){},revoke(){}}}',
    "Check",
    "*",
  ],
  createPostgresAgentExchangePermissionStore: [
    '{tenantId:"tenant",client:{query(){}}}',
    'tenant"',
    '*"',
  ],
  createTokenConfinedBroker: [
    '{guard:"synthetic",credentials:{resolve(){}},store:{available(){},revoke(){}},providers:{a:{execute(){}}},now:()=>1}',
    "()=>1",
    "false",
  ],
  "createTokenConfinedBroker.execute": [
    `{tenantId:"t",request:${request}}`,
    "purpose-bound",
    "general",
  ],
  createAgentExchangeDestinationRegistry: [registry, 'id:"a"', 'id:" a"'],
  "createAgentExchangeDestinationRegistry.submit": [
    `{tenantId:"t",request:${request},plaintext:bytes}`,
    "check",
    "missing",
  ],
  createBrowserVerificationDestination: [
    `{page:{evaluate(){}},request:${request},tenantId:"t",verifySuccess(){},assertAuthorized(){},profile:{id:"a",origin:"https://a.test",operation:"check",formSelector:"form",codeSelector:"input",submitSelector:"button",pathnames:["/"],formActionPathnames:["/"]}}`,
    "check",
    "other",
  ],
  createAgentExchangeHttpDestination: [
    '{endpoint:"https://a.test/check",id:"test",operations:["check"],secretField:"field"}',
    '"field"',
    '"bad field"',
  ],
  clipboardServiceProfile: [
    '{permission:{id:"p",label:"label",revision:"1",adapterRevision:"2",grant:{operation:"x",purpose:"y"}},email:{id:"e",operations:["x"]}}',
    '["x"]',
    "[]",
  ],
  discoverVerificationService: [
    '{origin:"https://example.com",accountEmail:"user@example.com",messages:[]}',
    "user@example.com",
    "PRIVATE_MARKER",
  ],
  createEmailVerificationCodeSource: [
    '{lookup:{find(){}},resolveAccountEmail(){},profiles:[{operations:["read"],correlation:{mode:"challenge-text"}}],lookupTimeoutMs:300000}',
    "300000",
    "300001",
  ],
  createRedisAgentExchangeMandateStore: [
    '{client:{eval(){}},keyPrefix:"key"}',
    '"key"',
    '""',
  ],
  createRedisOAuthAuthorizationSessionStore: [
    '{client:{take(){},putIfAbsent(){}},sealer:{open(){},seal(){}},keyPrefix:"key"}',
    '"key"',
    '""',
  ],
  createRedisAgentExchangeReceiptStore: [
    '{client:{eval(){},get(){}},tenantId:"t",codec:{open(){},seal(){}},keyPrefix:"key"}',
    '"key"',
    '""',
  ],
  createPostgresAgentExchangeStores: [
    '{client:{query(){}},tenantId:"tenant"}',
    '"tenant"',
    JSON.stringify("x".repeat(513)),
  ],
  createAgentExchangeSecureMessagingTransport: [
    "{client:{send(){}},receipts:{get(){},protected:true},resolveRoute(){},sendTimeoutMs:1}",
    "sendTimeoutMs:1",
    "sendTimeoutMs:0",
  ],
  createAgentExchangeA2aClient: [
    '{agentCard:{capabilities:{extensions:[{uri:"https://github.com/absolutejs/agent-exchange/extensions/a2a/v1"}]}},scope:{tenantId:"t",callerId:"c"},allowedOrigins:["https://a.test"],authorizeWrite:()=>grant,fetch:async()=>response}',
    "async()=>response",
    "false",
  ],
  createWebAuthnAgentExchangeApprovalProvider: [
    '{origin:"https://a.test",rpId:"a.test",resolveUserId(){},adapter:{createAuthenticationOptions(){},verifyAuthentication(){}},credentialStore:{listCredentialsByUser(){},saveCredential(){}},now:()=>1}',
    "()=>1",
    "false",
  ],
  "createWebAuthnAgentExchangeApprovalProvider.begin": [
    '{request:{requester:{subject:"u",authority:"https://a.test"}},subject:"u",challenge:"c",verifierOrigin:"https://a.test"}',
    '"u"',
    '"other"',
  ],
  createHardenedOAuthAuthorizationClient: [
    `{profile:${profile},sessionStore:{save(){},consume(){}},now:()=>1}`,
    "()=>1",
    "false",
  ],
  "createHardenedOAuthAuthorizationClient.begin": [
    '{assurance:{approval:"webauthn-verifier-bound",credential:"sender-constrained",execution:"purpose-bound"},resource:{origin:"https://a.test"}}',
    "sender-constrained",
    "bearer",
  ],
  createWebCryptoMandateJwsSigner: [
    `{keyId:"key",privateKey:${credentials}}`,
    "false",
    "true",
  ],
  createWebCryptoDpopProofSigner: [
    "{}",
    "{}",
    `{keyPair:{privateKey:${credentials.replace("false", "true")},publicKey:{}}}`,
  ],
  "createWebCryptoDpopProofSigner.createProof": [
    '{htm:"POST",htu:"https://a.test",nonce:"PRIVATE_MARKER"}',
    "POST",
    "post",
  ],
  evaluateOAuthProviderConformance: [
    '{provider:"local",authorizationEndpoint:"https://a.test/auth",tokenEndpoint:"https://a.test/token",documentationUrl:"https://a.test/doc",issuer:"https://a.test",resource:"https://a.test",recommendedScopes:["read"],capabilities:{authorizationCode:"supported",issuerIdentification:"supported",par:"supported",pkceS256:"supported",rar:"supported",resourceIndicators:"supported",senderConstrainedAccessTokens:"dpop"}}',
    '"local"',
    JSON.stringify("x".repeat(129)),
  ],
  createMicrosoftGraphOAuthProvider: [
    '"11111111-1111-4111-8111-111111111111"',
    '"11111111-1111-4111-8111-111111111111"',
    '"common"',
  ],
};
export const extensions = inventory.filter((row) =>
  row.pkg.startsWith("agent-exchange-"),
);
export const scans = extensions.flatMap((row) => {
  const pkg = "@absolutejs/" + row.pkg;
  const names = actionApis(pkg)[0]![1];
  return [...names, ...actionMethods(pkg)].map((api) => {
    const [name, method] = api.split(".");
    const prefix = "import {" + name + ' as make} from "' + pkg + '";';
    if (row.pkg === "agent-exchange-google")
      return {
        pkg,
        api,
        version: row.version,
        source: prefix + "evaluate(make);make();",
        expected: ["warn", "fail"],
      };
    const [valid, find, replacement] = specs[api]!;
    const start = method
      ? `const client=${name === "createWebCryptoDpopProofSigner" ? "await " : ""}make(${specs[name!]![0]});`
      : "";
    const source =
      prefix +
      start +
      [valid, valid.replace(find, replacement), "dynamic"]
        .map((arg) => (method ? "client." + method : "make") + "(" + arg + ");")
        .join("");
    return {
      pkg,
      api,
      version: row.version,
      source,
      expected: [
        name === "createWebCryptoMandateJwsSigner" ? "skip" : "ok",
        "fail",
        "skip",
      ],
    };
  });
});
