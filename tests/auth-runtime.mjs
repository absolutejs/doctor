import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { runDiagnostics, diagnose } from "@absolutejs/doctor";
import { mock } from "bun:test";
const { scans, compatible } = JSON.parse(readFileSync("cases.json", "utf8"));
const pkg = "@absolutejs/auth",
  sms = pkg + "-twilio";
const peer = diagnose({ packages: [sms], envKeys: [] }).checks.find(
  (c) => c.id === sms + "/peer/" + pkg,
);
assert.equal(peer?.status, compatible ? "ok" : "fail", JSON.stringify(peer));
for (let i = 0; i < scans.length; i += 5) {
  const batch = scans.slice(i, i + 5);
  const code = batch
    .map(({ path, api, args }, j) => {
      const [factory, method] = api.split(".");
      return (
        `import {${factory} as f${j}} from "${path}";` +
        (method ? `const client${j}=f${j}(config);` : "") +
        args
          .map(
            (a) =>
              (method ? "client" + j + "." + method : "f" + j) + "(" + a + ");",
          )
          .join("")
      );
    })
    .join("\n");
  writeFileSync("app.ts", code + '\nthrow Error("NEVER_EXECUTE")');
  const report = await runDiagnostics({
    packages: [...new Set(batch.map((b) => b.pkg))],
    envKeys: [],
  });
  assert(!JSON.stringify(report).includes("PRIVATE_MARKER"));
  for (const [index, { path, api }] of batch.entries()) {
    const rows = report.checks.filter(
      (c) =>
        c.source?.line === index + 1 &&
        c.source?.from === path &&
        c.source.api === api &&
        c.id.includes("/auth/"),
    );
    assert.deepEqual(
      rows.map((c) => c.status),
      ["ok", "fail"],
      api + " " + JSON.stringify(rows.map((c) => c.detail)),
    );
  }
}
const auth = await import("@absolutejs/auth");
if (compatible) {
  const { createTwilioVerificationProvider: make } = await import(
    "@absolutejs/auth-twilio"
  );
  const reference = "VE" + "1".repeat(32);
  const calls = [];
  const verifications = () => ({
    update: async () => {
      calls.push("cancel");
    },
  });
  verifications.create = async () => {
    calls.push("start");
    return { sid: reference, status: "pending" };
  };
  const client = {
    verify: {
      v2: {
        services: () => ({
          verifications,
          verificationChecks: {
            create: async () => {
              calls.push("check");
              return { sid: reference, status: "approved" };
            },
          },
        }),
      },
    },
  };
  const config = {
    profile: { client, verifyServiceSid: "VA" + "0".repeat(32) },
    serviceTokenTtlMs: 120000,
  };
  const provider = make(config);
  const input = {
    to: "+15550000000",
    channel: "sms",
    purpose: "step_up",
    subject: "PRIVATE_MARKER",
    reference,
    code: "fixture",
  };
  await assert.rejects(provider.start({ ...input, to: "123" }));
  await assert.rejects(provider.check({ ...input, reference: "bad" }));
  await assert.rejects(provider.cancel({ ...input, reference: "bad" }));
  assert.deepEqual(calls, []);
  assert.equal((await provider.start(input)).reference, reference);
  assert.equal((await provider.check(input)).status, "approved");
  await provider.cancel(input);
  assert.deepEqual(calls, ["start", "check", "cancel"]);
  for (const serviceTokenTtlMs of [119999, 86400001, 120000.5])
    assert.throws(() => make({ ...config, serviceTokenTtlMs }));
  assert.ok(make({ ...config, serviceTokenTtlMs: 86400000 }));
  assert.throws(() =>
    make({ ...config, templates: { step_up: { sms: "wrong" } } }),
  );
  assert.throws(() =>
    make({ ...config, profile: { client, verifyServiceSid: "bad" } }),
  );
} else {
  const entries = new Map();
  const redis = {
    get: async (key) => entries.get(key) ?? null,
    set: async (key, value, ttl) => {
      assert(ttl > 0 && ttl <= 60000);
      entries.set(key, value);
    },
    del: async (key) => entries.delete(key),
    keys: async (pattern) =>
      [...entries.keys()].filter((k) => k.startsWith(pattern.slice(0, -1))),
  };
  const sessions = auth.createRedisAuthSessionStore(
    redis,
    (user) => ({ id: user.id }),
    "test:",
  );
  const id = "f227b530-f897-49d9-a30d-45eb4df48686";
  await sessions.setSession(id, {
    user: { id: "A", ignored: "fixture" },
    expiresAt: Date.now() + 60000,
  });
  assert.deepEqual((await sessions.getSession(id)).user, { id: "A" });
  assert.deepEqual(await sessions.listSessionIds(), [id]);
  await sessions.removeSession(id);
  assert.equal(await sessions.getSession(id), undefined);
  assert.equal(entries.size, 0);
  for (const production of [false, true]) {
    writeFileSync(
      "app.ts",
      'import {auth} from "@absolutejs/auth/server";import {createInMemoryAuthSessionStore} from "@absolutejs/auth";auth({getUser(){},providersConfiguration:{},cookieSecure:false,authSessionStore:createInMemoryAuthSessionStore()})',
    );
    const { checks } = await runDiagnostics({
      packages: [pkg],
      production,
      envKeys: [],
    });
    for (const [api, status] of [
      ["auth", production ? "fail" : "ok"],
      ["createInMemoryAuthSessionStore", production ? "warn" : "ok"],
    ]) {
      assert(
        checks.some(
          (c) =>
            c.source?.api === api &&
            c.id.includes("/auth/") &&
            c.status === status,
        ),
        api + " " + status,
      );
    }
  }
  const issuer = "https://auth.example",
    oidc = { issuer };
  const server = await import("@absolutejs/auth/server");
  const base = {
    getUser() {
      return null;
    },
    providersConfiguration: {},
  };
  const registration = { postClaimScopes: ["read"] };
  const agentAuth = {
    authorizationServer: issuer,
    scopes: ["read"],
    agentRegistration: registration,
  };
  for (const setup of [auth.auth, server.auth, auth.createAuthApplications]) {
    for (const [change, message] of [
      [{ push: {} }, /requires the OIDC/],
      [{ push: {}, nativePush: {}, oidc }, /not both/],
      [
        {
          oidc,
          apikeys: {
            apiClientStore: {},
            accessTokenStore: {},
            tokenRoute: "/oauth2/token/",
          },
        },
        /Conflicting auth token/,
      ],
      [
        {
          oidc,
          agentAuth: {
            ...agentAuth,
            authorizationServer: "https://other.example",
          },
        },
        /must equal/,
      ],
      [{ oidc, agentAuth: { ...agentAuth, scopes: [] } }, /undeclared scopes/],
      [
        {
          oidc,
          agentAuth: {
            ...agentAuth,
            agentRegistration: { ...registration, allowAnonymous: true },
          },
        },
        /revokeAccessTokens/,
      ],
      [
        {
          oidc,
          agentAuth: {
            ...agentAuth,
            agentRegistration: { ...registration, tokenTtlMs: 0 },
          },
        },
        /must be positive/,
      ],
    ])
      await assert.rejects(setup({ ...base, ...change }), message);
  }
  assert.equal(auth.resolveCookieSecure(false), false);
  const resource = {
    resource: "https://api.example",
    metadataUrl: "https://api.example/meta",
    scopes: ["read"],
    name: "API",
  };
  const guide = {
    authorizationServer: issuer,
    serviceName: "Demo",
    resources: [resource],
  };
  assert.ok(auth.generateAgentOAuthGuide(guide));
  assert.throws(() =>
    auth.generateAgentOAuthGuide({ ...guide, resources: [resource, resource] }),
  );
  const options = {
    issuer,
    clientId: "test",
    redirectUri: "app://callback",
    storage: {},
    links: {},
  };
  for (const path of ["/client", "/client/mobile"]) {
    const { createMobileAuthClient: make } = await import(pkg + path);
    assert.ok(make(options));
    assert.throws(
      () => make({ ...options, issuer: "http://issuer.example" }),
      /HTTPS/,
    );
    assert.throws(() => make({ ...options, allowedOrigins: ["relative"] }));
  }
  for (const name of [
    "expo-crypto",
    "expo-linking",
    "expo-secure-store",
    "expo-web-browser",
    "react-native",
  ])
    mock.module(name, () => ({ AppState: {} }));
  const expo = await import("@absolutejs/auth-expo");
  assert.ok(
    expo.createAbsoluteExpoAuthClient({
      ...options,
      storagePrefix: "a".repeat(80),
    }),
  );
  assert.throws(() =>
    expo.createAbsoluteExpoAuthClient({
      ...options,
      storagePrefix: "a".repeat(81),
    }),
  );
  assert.throws(() =>
    expo.createAbsoluteExpoAuthAdapters({
      redirectUri: "app://callback",
      launchUrlTimeoutMs: -1,
    }),
  );
}
console.log(
  scans.length +
    " scanner pairs and " +
    (compatible
      ? "Verify lifecycle"
      : "peer mismatch, Auth host, OAuth guide and mobile runtime") +
    " passed",
);
