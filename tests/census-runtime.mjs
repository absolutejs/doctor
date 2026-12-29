// Runs only in an isolated consumer. Native Expo dependencies are test doubles.
import { mock } from "bun:test";
import { runDiagnostics, diagnose } from "@absolutejs/doctor";
import { writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
const pkg = (n) => "@absolutejs/" + n;
const check = async (name) => {
  const result = await runDiagnostics({
    packages: [pkg(name)],
    production: true,
    envKeys: [],
  });
  assert(!JSON.stringify(result).includes("PRIVATE_MARKER"));
  if (["audit", "attest", "consent", "compute", "compliance"].includes(name))
    assert(
      result.checks.some(
        (c) => c.source?.from === pkg(name) && c.status === "fail",
      ),
      name + " source check missing",
    );
  const rows = result.checks.filter((c) =>
    c.id.startsWith(pkg(name) + "/provider/"),
  );
  assert(rows.length > 0, name + " provider unavailable");
  return rows;
};
const cases = [
  [
    "commerce-customcat",
    "createCustomCatCatalog",
    "{apiKey:'PRIVATE_MARKER',timeoutMs:0}",
  ],
  [
    "commerce-dubow",
    "createDubowClient",
    "{userId:0,password:'PRIVATE_MARKER'}",
  ],
  ["commerce-easypost", "createEasyPostProvider", "{apiKey:''}"],
  [
    "commerce-nmi",
    "createNmiPayment",
    "{profile:{gatewayBase:'http://bad.example',features:[]}}",
  ],
  [
    "commerce-stripe",
    "createStripePayment",
    "{secretKey:'PRIVATE_MARKER',webhookSecrets:[]}",
  ],
  ["attest", "defineGithubWorkflowIdentity", "{issuer:'PRIVATE_MARKER'}"],
  ["audit", "createAudit", "{sinks:[]}"],
  [
    "compliance",
    "createCompliancePolicy",
    "{classifications:{pii:{id:'wrong',retentionMs:-1}}}",
  ],
  ["consent", "createConsentStore", "{categories:[],region}"],
  ["health", "createHealthChecker", "{defaultTimeoutMs:0}"],
  ["incidents", "createIncidentDeliveryWorker", "{deliver(){},store:{}}"],
  ["logs", "createLogger", "{sinks:[]}"],
  ["queue", "createQueueWorker", "{registry,store,concurrency:0}"],
  ["reliability", "createPostgresTransactionRunner", "{query(){}}"],
  [
    "slo",
    "evaluateSlo",
    "{id:'demo',windowMs:100,objective:0.99,minimumSamples:0},{complete:true,good:99,total:100,start:0,end:100}",
  ],
];
for (const [name, api, input] of cases) {
  writeFileSync(
    "app.ts",
    `import {${api} as use} from "${pkg(name)}";use(${input}); throw Error("NEVER_EXECUTE")`,
  );
  const rows = await check(name);
  assert(
    rows.some((c) => c.status === "fail"),
    name + " " + JSON.stringify(rows),
  );
}
writeFileSync(
  "app.ts",
  'import {defineTask} from "@absolutejs/compute";import {native} from "@absolutejs/compute/native";export default defineTask(native({}));',
);
assert((await check("compute")).some((c) => c.status === "fail"));
const backend = await check("isolated-jsc");
assert(
  backend.some(
    (c) => c.id.endsWith("/backend") && ["ok", "warn"].includes(c.status),
  ),
);
const project = JSON.parse(readFileSync("package.json", "utf8"));
const manifest = JSON.parse(
  readFileSync("node_modules/@absolutejs/doctor/manifest.json", "utf8"),
);
const name = "@absolutejs/fixture";
writeFileSync(
  "package.json",
  JSON.stringify({
    ...project,
    name,
    version: "1.0.0",
    absolutejs: { manifestContract: 2 },
    exports: {
      "./manifest": "./manifest.mjs",
      "./manifest.json": "./manifest.json",
    },
  }),
);
writeFileSync("manifest.mjs", 'throw Error("NEVER_EXECUTE")');
for (const [identity, status] of [
  ["@absolutejs/other", "warn"],
  [name, "ok"],
]) {
  manifest.identity.name = identity;
  writeFileSync("manifest.json", JSON.stringify(manifest));
  writeFileSync(
    "changelog.json",
    JSON.stringify({ contract: 1, name: identity, releases: [] }),
  );
  for (const key of ["manifest", "changelog"])
    assert((await check(key)).some((c) => c.status === status));
}
for (const key of ["bvm", "doctor", "angular-check", "vue-check"]) {
  const report = diagnose({ packages: [pkg(key)], envKeys: [] });
  assert(
    report.checks.some((c) => c.id.includes("/cli/") && c.status === "ok"),
    key,
  );
  if (key === "bvm")
    assert(
      report.checks.some(
        (c) => c.id.endsWith("/launcher/native") && c.status === "warn",
      ),
    );
}
for (const key of [
  "expo-crypto",
  "expo-linking",
  "expo-secure-store",
  "expo-web-browser",
  "react-native",
])
  mock.module(key, () => ({ AppState: {} }));
const expo = await import("@absolutejs/auth-expo");
const adapter = {
  redirectUri: "app://login",
  storagePrefix: "a".repeat(80),
  launchUrlTimeoutMs: 0,
};
assert.ok(expo.createAbsoluteExpoAuthAdapters(adapter));
assert.throws(() =>
  expo.createAbsoluteExpoAuthAdapters({
    ...adapter,
    storagePrefix: adapter.storagePrefix + "a",
  }),
);
assert.throws(() =>
  expo.createAbsoluteExpoAuthAdapters({ ...adapter, launchUrlTimeoutMs: -1 }),
);
assert.throws(
  () =>
    expo.createAbsoluteExpoAuthClient({
      ...adapter,
      clientId: "a",
      issuer: "http://example.org",
    }),
  /HTTPS/,
);
const eden = await import("@absolutejs/eden");
assert.deepEqual(
  eden.normalizeOffsetPage(
    { limit: 100, offset: -1 },
    { defaultLimit: 5, maxLimit: 10 },
  ),
  { limit: 10, offset: 0 },
);
assert.equal(eden.getPageCount(3, 2), 2);
assert.equal(eden.clampPageIndex(4, 3, 2), 1);
assert.deepEqual(eden.getPageRange(0, 10, 0, 0), { start: 0, end: 0 });
const fetcher = eden.withResponseDeadline(
  async (input, init) => new Response(init?.signal ? "read" : "write"),
  { ms: 100 },
);
assert.equal(await (await fetcher("https://example.org")).text(), "read");
assert.equal(
  await (await fetcher("https://example.org", { method: "POST" })).text(),
  "write",
);
const recovery = await import("@absolutejs/recovery");
const plan = {
  tenant: "test",
  project: "app",
  environment: "dev",
  target: "db",
  revision: "one",
  engine: "sqlite",
  vault: "test",
};
assert.equal(recovery.binding(plan).length, 64);
assert.throws(() => recovery.binding({ ...plan, tenant: "t".repeat(181) }));
const key = () =>
  generateKeyPairSync("ed25519").publicKey.export({
    format: "pem",
    type: "spki",
  });
const authority = {
  plan,
  writerPublicKey: key(),
  drillPublicKey: key(),
  read() {
    throw Error("No external calls");
  },
};
assert.ok(recovery.createRecoveryAuthority(authority));
assert.throws(() =>
  recovery.createRecoveryAuthority({
    ...authority,
    writerPublicKey: authority.drillPublicKey,
  }),
);
assert.throws(() => diagnose({ packages: ["PRIVATE_MARKER"] }));
await assert.rejects(
  runDiagnostics({
    build: true,
    metadataOnly: true,
    packages: [pkg("compute")],
  }),
);
console.log(
  "Verified 19 local providers, four CLI installations, Expo adapters, Eden, Recovery and Doctor",
);
