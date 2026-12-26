const plan = {
  name: "team",
  metadata: { tier: "paid" },
  pricedDimensions: { calls: { label: "Calls", perUnitMicros: 1 } },
};
const invoice = {
  tenant: "local",
  period: { start: 0, end: 1 },
  usage: { calls: 0 },
  plan,
};
const scope = {
  recipient: "PRIVATE_MARKER",
  programId: "alerts",
  purpose: "status",
  transport: "sms",
};
const proof = { source: "local", at: 0 };
const preference = {
  tenant: "t",
  id: "e",
  kind: "grant",
  owner: "a",
  purpose: "p",
  evidence: "ref",
  at: 0,
  channel: "sms",
  destination: "+12125550123",
};
const region = { country: "US", regime: "opt-out", source: "country" };
const store = {
  categories: ["stats", "ads"],
  gpcCategories: ["ads"],
  region,
  storage: null,
};
const pool = { isolation: "process", binaryMiB: 2, maxReplyBytes: 67108864 };
const json = (...args: unknown[]) =>
  args.map((v) => JSON.stringify(v)).join(",");
const pair = (good: unknown, bad: unknown): [string, string] => [
  json(good),
  json(bad),
];
export const platformReceivers = {
  createConsentStore: json(store),
  createPool: json(pool),
};
export const platformCases: Record<string, [string, string]> = {
  createPlan: pair(plan, { ...plan, metadata: { tier: 3 } }),
  computeInvoice: pair(invoice, { ...invoice, tenant: " tenant " }),
  readProviderBalances: [
    '{pinecone:{tokensUsed:0,monthlyTokenLimit:null,capturedAt:"now"},brave:null}',
    '{brave:{monthlyLimit:2,monthlyRemaining:3,resetSeconds:1,capturedAt:"now"}}',
  ],
  validateKey: pair("private/file", "private/../PRIVATE_MARKER"),
  collectBody: ['"é",{maxBytes:2}', '"é",{maxBytes:1}'],
  parseByteRange: ['"bytes=0-1",2', '"bytes=0-1",-1'],
  createCompliancePolicy: [
    '{classifications:{logs:{id:"logs",retentionMs:Infinity}},tenantOverrides:{t:{logs:{retentionMs:0}}}}',
    "{classifications:{},tenantOverrides:{t:{logs:{retentionMs:1}}}}",
  ],
  createMessagingConsentLedger: [
    "{store:{append(){},history(){},latest(){}}}",
    "{store:{append(){},history(){}}}",
  ],
  createMessagingConsentDispatchPolicy: [
    "{ledger:{decision(){}}}",
    "{ledger:{decision:0}}",
  ],
  "createMessagingConsentLedger.grant": [
    json(scope, proof),
    json(scope, { ...proof, at: -1 }),
  ],
  "createMessagingConsentLedger.revoke": [
    json(scope, proof),
    json(scope, { ...proof, source: " " }),
  ],
  "createMessagingConsentLedger.decision": pair(scope, {
    ...scope,
    transport: "email",
  }),
  "createMessagingConsentLedger.history": pair(scope, {
    ...scope,
    programId: "",
  }),
  createNotificationPreferences: [
    "{store:{transaction(){}},resolve(){},verifyEvidence(){}}",
    "{store:{},resolve(){},verifyEvidence(){}}",
  ],
  "createNotificationPreferences.record": pair(preference, {
    ...preference,
    destination: "bad",
  }),
  "createNotificationPreferences.adopt": [
    json(preference, "review"),
    json(preference, " "),
  ],
  createConsentStore: pair(store, { ...store, gpcCategories: ["other"] }),
  "createConsentStore.decide": pair({ ads: false }, { other: true }),
  "createConsentStore.applyRemote": pair(
    { choices: { ads: false }, decidedAt: 0 },
    { choices: { ads: 1 }, decidedAt: 0 },
  ),
  "createConsentStore.setRegion": pair(region, {
    ...region,
    source: "unknown",
  }),
  "createConsentStore.setGpc": pair(false, "false"),
  guardConsent: [
    '{category:"stats",store:{getState(){},subscribe(){}},start(){}}',
    '{category:"stats",store:{getState(){}},start(){}}',
  ],
  resolveRegion: [
    '{rules:{fallback:"opt-in",optOutCountries:["US"]}}',
    '{rules:{fallback:"opt-in",optOutCountries:["us"]}}',
  ],
  capacity: ["{reserveMiB:0,processes:1}", "{processes:0}"],
  createPool: pair(pool, { ...pool, isolation: "thread" }),
  defineTask: ['"file:///tmp/task.ts",x=>x', '"https://local.test/task",x=>x'],
  processOnly: ["x=>x", "false"],
  "createPool.run": ["task,input,{binaryMiB:2}", "task,input,{binaryMiB:3}"],
  "createPool.stream": [
    "task,source,{chunkBytes:2097152}",
    "task,source,{chunkBytes:2097153}",
  ],
};
