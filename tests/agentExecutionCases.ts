export const grant = `{issuerAgentId:"a",subjectAgentId:"b",userId:"u",audience:"local",scopes:["read"],effects:["lookup"],resourceTypes:["order"],expiresAt:4102444800000,spendLimit:{amountMinor:1,currency:"USD"}}`;
export const components =
  '[{name:"worker",capability:"operations",instance:{},productionReady:()=>true}]';
const tool = `{provider:{},model:"local",messages:[],maxTurns:2,tools:{lookup:{execution:"read-only",handler:()=>1}}}`;
const price = `{apiKey:"PRIVATE_MARKER",organization:"org",project:"project",client:{query(){},transaction(){}},storage:"accept-openai-retention",zeroDataRetention:false,budgetRounding:"ceil-per-attempt",price:{version:"v1",approvedBy:"host",termsId:"t",organization:"org",project:"project",currency:"USD",model:"gpt-5.4-mini-2026-03-17",tier:"default",billing:"flat-text-only",inputMicrosPerMillion:2,cachedMicrosPerMillion:1,outputMicrosPerMillion:2,validFrom:1,expiresAt:4102444800000}}`;
const run =
  '{scope:"local",period:"day",authorizationId:"a",runId:"r",maxMicros:1,maxRequests:1,expiresAt:4102444800000,maxOutputTokens:16},async()=>1';
const http =
  '{id:"a",kind:"http",methods:["GET"],origins:["https://local.test"],pathPrefixes:["/api"]},{kind:"http",requestId:"r",capabilityId:"a",method:"GET",url:"https://local.test/api/x"}';
const exec =
  '{authorize:async()=>({actionId:"a",inputDigest:"d"}),store:{durable:true,get(){},enqueue(){},updateDispatch(){}}}';
const runtime =
  "{store:createMemoryAgentRuntimeStore(),driver:{next(){}},driverSpend(){},effects:{durable:true,submit(){},lookup(){},cancel(){}},leaseMs:2147483647}";
const play =
  "{authorize(){},authorizeMutation(){},adapter:{catalog(){},plan(){},execute(){}},plans:{get(){},save(){}}}";
const agency =
  '{audience:"local",store:{get(){},save(){},listForAgent(){},revokeTree(){}}}';
const actor = { tenantId: "tenant", userId: "user", agentId: "agent" };
const scope = { ...actor, namespace: "orders" };
const write = {
  actor,
  scope,
  key: "k",
  value: 1,
  requestId: "epoch001:r",
  provenance: {
    source: "test",
    sourceType: "user",
    digest: "test",
    retrievedAt: "2020-01-01T00:00:00Z",
  },
};
const memory =
  '{mode:"synthetic",store:createMemoryAgentMemoryStore(),verifyActor:()=>true,authorize:()=>true,epoch:"epoch001",now:()=>1700000000000}';
const hook =
  'async()=>{}, {source:"orders",eventIdHeader:"x-id",maxBodyBytes:1048576,timeoutMs:60000}';
const discovery =
  '{registryUrl:"https://registry.test",fetch:async()=>{},document:{document:{id:"https://agent.test/card"},signatures:[{algorithm:"local",keyId:"k",createdAt:"2020-01-01T00:00:00Z",digest:"d",value:"PRIVATE_MARKER"}]}}';
const identity = {
  agentId: "a",
  subject: "s",
  authority: "https://agent.test",
};
export const exchange = {
  requester: identity,
  recipient: identity,
  purpose: "test",
  secretKind: "token",
  resource: {
    accountRef: "account",
    operation: "read",
    provider: "local",
    origin: "https://agent.test",
  },
  assurance: { approval: "policy", credential: "bearer", execution: "general" },
  expiresAt: 200,
};
export const options = {
  now: 100,
  maxTtlMs: 100,
  allowInsecureLocalhost: false,
  allowedProcessingModes: ["tool-confined"],
};
export const request = {
  ...exchange,
  processingMode: "tool-confined",
  createdAt: 99,
  nonce: "PRIVATE_MARKER",
  actionId: "action",
  exchangeId: "exchange",
  maximumUses: 1,
};
const context =
  '{values:[],evidence:{scope:{tenantId:"t",userId:"u",agentId:"a",runId:"r"},verifyProof:()=>false},dataPolicy:{sink:"data",allowedPurposes:["data"],deniedTaints:["secret"]}}';
export const report = {
  observedAt: 1,
  suite: "agent-action",
  passed: 4,
  failed: 0,
  results: [
    "single-use-lease",
    "failed-execution-consumes-lease",
    "denial-cannot-lease",
    "approval-input-binding",
  ].map((n) => ({ name: "action/" + n, passed: true })),
};
const args = (...values: unknown[]) =>
  values.map((v) => JSON.stringify(v)).join(",");
export const receivers: Record<string, string> = {
  defineAgentStack: components,
  createAgentMemory: memory,
  createAgentDelegationAuthority: '{audience:"local"}',
};
export const cases: Record<string, [string, string]> = {
  createAgentMemory: [memory, memory.replace("()=>1700000000000", "false")],
  "createAgentMemory.put": [
    args(write),
    args({ ...write, requestId: "previous:r" }),
  ],
  "createAgentMemory.get": [
    args(actor, scope, "k"),
    args(actor, { ...scope, tenantId: "other" }, "k"),
  ],
  createAgentInboxWebhookHandler: [hook, hook.replace("1048576", "1048577")],
  submitAgentDocument: [
    discovery,
    discovery.replace("signatures:", "missing:"),
  ],
  validateAgentExchangeInput: [
    args(exchange, options),
    args(exchange, options).replace('"policy"', '"standing-mandate"'),
  ],
  validateAgentExchangeRequest: [
    args(request, options),
    args({ ...request, maximumUses: 2 }, options),
  ],
  compileGuardedAgentContext: [
    context,
    context.replace('"secret"', '"unknown"'),
  ],
  inspectAgentConformance: [args([report]), args([{ ...report, passed: 3 }])],

  createAgentDelegationAuthority: [agency, agency.replace("save(){},", "")],
  "createAgentDelegationAuthority.issue": [
    grant,
    grant.replace('"local"', '"other"'),
  ],
  "createAgentDelegationAuthority.delegate": [
    '"p",' + grant,
    '"p",' + grant.replace("USD", "usd"),
  ],
  createAgentRuntimeEffectExecutor: [exec, exec.replace("true", "false")],
  defineAgentStack: [components, components.replace("true", '"yes"')],
  "defineAgentStack.get": ['"worker"', '"missing"'],
  createAgentPlaygroundHandler: [
    play,
    play.replace("execute(){}", "execute:false"),
  ],
  createAgentRuntime: [runtime, runtime.replace("3647", "3648")],
  authorizeAgentSandboxAction: [http, http.replace("/api/x", "/apix")],
  generateAIWithTools: [tool, tool.replace('"local"', '""')],
  streamAIWithTools: [
    tool.replace("maxTurns", "toolChoice:{name:'lookup'},maxTurns"),
    tool.replace("maxTurns", "stopAfterTools:['absent'],maxTurns"),
  ],
  createAIGateway: [price, price.replace("v1", "bad version")],
  "createAIGateway.run": [run, run.replace("4102444800000", "1")],
};
