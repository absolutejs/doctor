import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";

const base = "@absolutejs/agent-exchange";
const targets = [
  ["", "0.6.0", "createAgentExchangeReceiver"],
  ["-broker", "0.3.2", "createTokenConfinedBroker"],
  ["-a2a", "0.3.2", "createAgentExchangeA2aHandler"],
  ["-browser", "0.3.2", "createBrowserVerificationDestination"],
  ["-destinations", "0.3.3", "createAgentExchangeDestinationRegistry"],
  ["-discovery", "0.1.3", "discoverVerificationService"],
  ["-email", "0.6.3", "createEmailVerificationCodeSource"],
  ["-google", "0.2.2", "GOOGLE_GMAIL_OAUTH_PROVIDER"],
  ["-http-destination", "0.3.1", "createAgentExchangeHttpDestination"],
  ["-local", "0.1.3", "createLocalCodeRecipient"],
  ["-mandate-stores", "0.2.3", "createRedisAgentExchangeMandateStore"],
  ["-mandate-webcrypto", "0.2.2", "createWebCryptoMandateJwsSigner"],
  ["-microsoft", "0.2.2", "createMicrosoftGraphOAuthProvider"],
  ["-oauth", "0.3.2", "createHardenedOAuthAuthorizationClient"],
  ["-oauth-stores", "0.2.1", "createRedisOAuthAuthorizationSessionStore"],
  ["-oauth-webcrypto", "0.2.3", "createWebCryptoDpopProofSigner"],
  ["-permissions", "0.2.2", "createAgentExchangePermissionManager"],
  ["-postgres", "0.1.2", "createPostgresAgentExchangeStores"],
  ["-provider-conformance", "0.4.0", "inspectSandboxA2aConformance"],
  ["-secure-messaging", "0.1.2", "createAgentExchangeSecureMessagingHandler"],
  ["-secure-messaging-stores", "0.0.3", "createRedisAgentExchangeReceiptStore"],
  [
    "-webauthn",
    process.env.WEBAUTHN_SPEC ?? "0.6.4",
    "createWebAuthnAgentExchangeApprovalProvider",
  ],
];
const deps = Object.fromEntries(targets.map(([p, v]) => [base + p, v]));
const selectors = targets.map(([p]) => "--agent-exchange" + p);
const flag = "--agent-exchange-provider-conformance";
withConsumer(
  flag,
  {
    ...deps,
    "@absolutejs/a2a": "0.4.0",
    "@absolutejs/secure-messaging": "0.6.2",
    "@absolutejs/e2ee-webcrypto": "0.3.0",
    "@absolutejs/auth": "0.113.3",
    "drizzle-orm": "1.0.0-rc.6",
  },
  ({ check, root, run }) => {
    const broken = targets
      .map(
        ([suffix, , api], i) =>
          "import {" +
          api +
          " as check" +
          i +
          '} from "' +
          base +
          suffix +
          '";' +
          (suffix === "-google"
            ? "const descriptor=check" + i + ";"
            : "check" + i + "({randomBytes:false});"),
      )
      .join("\n");
    const inline = check(
      'import {GOOGLE_GMAIL_OAUTH_PROVIDER as provider} from "@absolutejs/agent-exchange-google";evaluate(provider)',
      ["--agent-exchange-google"],
    );
    assert(
      inline.some(
        (c) => c.label === "GOOGLE_GMAIL_OAUTH_PROVIDER" && c.status === "skip",
      ),
    );
    const result = check(broken, selectors, 1).filter((c) => c.source);
    for (const [suffix, , api] of targets) {
      const row = result.find(
        (r) => r.package === base + suffix && r.label === api,
      );
      assert.equal(
        row?.status,
        suffix === "-google" ? "skip" : "fail",
        api + " " + row?.detail,
      );
    }
    assert.equal(
      check(broken, ["--agent-exchange"], 1).filter((r) => r.source).length,
      1,
    );
    assert(
      !check(broken, [...selectors, "--metadata-only"]).some((r) => r.source),
    );
    const source = `
import {createAgentExchangeStandingMandateAuthority as authority} from "@absolutejs/agent-exchange";
import {createWebCryptoMandateJwsSigner as signer} from "@absolutejs/agent-exchange-mandate-webcrypto";
import {createHardenedOAuthAuthorizationClient as client} from "@absolutejs/agent-exchange-oauth";
import {createMemoryOAuthAuthorizationSessionStore as memory} from "@absolutejs/agent-exchange-oauth-stores";
import {createAgentExchangeA2aClient as a2a} from "@absolutejs/agent-exchange-a2a";
import {approveAgentExchangeWithPasskey as approve} from "@absolutejs/agent-exchange-webauthn/client";
const headers=loadHeaders();
a2a({headers,preparationHeaders:headers,agentCard:card});
authority({store:db,verifier,signer:signer({keyId:"PRIVATE_MARKER",privateKey:key}),allowedAlgorithms:["EdDSA"]});
client({profile:config,sessionStore:memory()});
approve({begin:()=>{},verify:()=>{}});
`;
    const findings = check(source, [...selectors, "--production"], 1);
    for (const message of ["distinct preparation", "ES256", "durable shared"])
      assert(
        findings.some((c) => c.detail.includes(message)),
        message,
      );
    assert(
      findings.some(
        (c) =>
          c.label === "approveAgentExchangeWithPasskey" && c.status === "ok",
      ),
    );
    const positive = check(
      source
        .replace("preparationHeaders:headers", "preparationHeaders:other")
        .replace("EdDSA", "ES256"),
      selectors,
    );
    assert(!positive.some((c) => c.detail.includes("durable shared")));
    const reports = JSON.parse(
      run(root, [
        "-e",
        `
import {inspectOAuthConformance as oauth,inspectSandboxA2aConformance as sandbox} from "@absolutejs/agent-exchange-provider-conformance";
import {GOOGLE_GMAIL_OAUTH_PROVIDER as google} from "@absolutejs/agent-exchange-google";
import {createMicrosoftGraphOAuthProvider as microsoft} from "@absolutejs/agent-exchange-microsoft";
const fixture={...google,provider:"PRIVATE_MARKER",capabilities:{...google.capabilities,issuerIdentification:"supported",par:"supported",rar:"supported",resourceIndicators:"supported",senderConstrainedAccessTokens:"dpop"}};
const closed=await sandbox({acknowledgeExecution:"sandbox-only",origin:"https://example.invalid",fetch:async()=>new Response(null,{status:503}),a2aHeaders:()=>({}),preparationHeaders:()=>({}),createRequest:()=>{throw Error("PRIVATE_MARKER")}});
console.log(JSON.stringify([oauth(google),oauth(microsoft("6756f6d7-8e09-4ef9-b445-ed07092748ac")),oauth(fixture),closed]))
`,
      ]),
    );
    assert(!JSON.stringify(reports).includes("PRIVATE_MARKER"));
    function evidence(data, exit = 1) {
      writeFileSync(join(root, "exchange.json"), JSON.stringify(data));
      const row = check("", [flag, "--evidence", "exchange.json"], exit).find(
        (c) => c.id.includes("/evidence/"),
      );
      assert.equal(row?.status, exit ? "fail" : "ok");
      return row.detail;
    }
    assert(evidence(reports[0]).includes("par"));
    assert(evidence(reports[1]).includes("issuerIdentification"));
    assert(evidence(reports[2], 0).includes("7 reported"));
    assert(evidence(reports[3]).includes("discovery"));
    assert(evidence({ ...reports[2], observedAt: 0 }).includes("expired"));
    for (const patch of [
      { checks: {} },
      { profile: "PRIVATE_MARKER" },
      { debug: "PRIVATE_MARKER" },
      { checks: { ...reports[2].checks, par: "true" } },
    ])
      assert(
        evidence({ ...reports[2], ...patch }).includes("valid local report"),
      );
    console.log(
      "Verified all 22 installed Exchange packages, focused and metadata-only scans, OAuth descriptors and sandbox evidence",
    );
  },
);
