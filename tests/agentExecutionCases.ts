import { commerceCases, commerceReceivers } from "./commerceCases.js";
import { platformCases, platformReceivers } from "./platformCases.js";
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
const a2aClient =
  '{agentCard:{name:"agent",version:"1",description:"test",skills:[],defaultInputModes:["text"],defaultOutputModes:["text"],capabilities:{},supportedInterfaces:[{url:"https://a.test/rpc",protocolBinding:"JSONRPC",protocolVersion:"1.0",tenant:"t"}]},scope:{tenantId:"t",callerId:"c"},execution:{classify:()=>"read-only"},allowedOrigins:["https://a.test"],timeoutMs:2147483647}';
const rep =
  '{tenantId:"t",maxAgeMs:60000,store:{get(){},put(){},list(){},update(){}},verifyEvidence(){},authorize(){},priorStrength:0.1,issuerWeights:{sample:1}}';
const generatedAt = "2020-01-01T00:00:00.000Z";
const assessment = {
  tenantId: "tenant",
  subject: "user",
  version: "1",
  scope: "local",
  descriptorDigest: "sha256:" + "a".repeat(64),
  generatedAt,
  score: 99,
  confidence: 1,
  negativeWeight: 0,
  positiveWeight: 1,
  issuerCount: 1,
  evidenceCount: 2,
  observations: 2,
};
const record = {
  agent: {
    id: "https://a.test/id",
    name: "agent",
    description: "test",
    version: "1",
    url: "https://a.test",
    capabilities: [{ id: "c" }],
    interfaces: [{ type: "a2a", url: "https://a.test/rpc" }],
  },
  verification: { kind: "snapshot", checkedAt: generatedAt },
  signatures: ["PRIVATE_MARKER"],
};
const snapshot = {
  schema:
    "https://absolutejs.github.io/agents/schemas/agent-registry-index/v2.json",
  generatedAt,
  count: 1,
  agents: [record],
};
const packages = {
  schema: "v1",
  generatedAt,
  count: 1,
  packages: [
    {
      name: "@absolutejs/example",
      category: "agent",
      version: "1.0.0",
      description: "test",
      npm: "https://registry.test",
      repository: "https://repo.test",
      standards: ["mcp"],
    },
  ],
};
const mcpClient =
  '{url:"https://mcp.test",timeoutMs:2147483647,authorizeTool:()=>({execution:"read-only"})}';
const budget =
  '{tool:{name:"example",description:"test",execution:"read-only",handler(){},inputSchema:{type:"object"},taskSupport:"forbidden"},budgetPolicy:"explicit",execute(){}}';
const mapping = {
  subject: [{ id: "token.sub" }],
  resource: [{ id: "params.name" }],
  context: [{ id: "params.name" }],
};
const coaz = {
  name: "example",
  coaz: true,
  inputSchema: { "x-coaz-mapping": mapping },
};
const requestCoaz = `{tool:${args(coaz)},arguments:{},token:{},verifyToken:()=>false,evaluate(){}}`;
const aarp = '{trustedOrigins:["https://policy.test"]}';
const catalog = [
  { transportName: "lookup", risk: "R0", authorization: { effects: ["read"] } },
  {
    transportName: "update",
    risk: "R1",
    authorization: { effects: ["write"] },
  },
];
const webTool =
  '{name:"example",description:"lookup",inputSchema:{type:"object"},execute(){}},{maxDescriptionLength:6}';
export const protocolSamples = {
  assessment,
  snapshot,
  packages,
  coaz,
  catalog,
};
export const receivers: Record<string, string> = {
  ...platformReceivers,
  ...commerceReceivers,
  createA2aClient: a2aClient.replace(',tenant:"t"', ""),
  createMcpClient: mcpClient,
  createAarpClient: aarp,
  createWebMcpEffectCatalog: args(catalog),
  defineAgentStack: components,
  createAgentMemory: memory,
  createAgentDelegationAuthority: '{audience:"local"}',
};
const fixture = "{synthetic:true}";
const workflow = {
  issuer: "https://token.actions.githubusercontent.com",
  repository: "org/app",
  sha: "a".repeat(40),
  ref: "refs/heads/main",
  workflowPath: ".github/workflows/build.yml",
};
const blob = { identity: workflow, artifactPath: "dist/app" };
const imageInput = {
  identity: workflow,
  imageReference: "ghcr.io/org/app@sha256:" + "b".repeat(64),
  provenancePath: "prov.json",
  sbomPath: "sbom.json",
};
const predicate = {
  identity: workflow,
  invocationUrl: "https://github.com/org/app/actions/runs/1",
};
const managed =
  '{registry:{},authority:{agentId:"a",executor:"worker",scopes:[],durable:true,agency:{execute(){}}},store:{protected:true,transaction(){}},blob:{pinExact(){},inspectExactPin(){},read(){},release(){}},maintenance(){},identity(){},authorize(){},share(){},asset(){},grant(){},review(){}}';
const listPair: [string, string] = ["{limit:1000}", "{limit:1001}"];
const drizzlePair: [string, string] = [
  "{db:{select(){},insert(){},delete(){}}}",
  "{db:{select(){}}}",
];
const sqlPair: [string, string] = [
  '{table:"' + "a".repeat(53) + '"}',
  '{table:"' + "a".repeat(54) + '"}',
];
const auditCases: Record<string, [string, string]> = {
  managedArtifacts: [
    managed,
    managed.replace("protected:true", "protected:false"),
  ],
  createArtifactService: [
    fixture + ",{store:{},registry:{}}",
    fixture + ",{store:{}}",
  ],
  createArtifactTools: [
    fixture + ',{ownerId:"u",createdBy:"a",service:{}}',
    fixture + ',{ownerId:"u",service:{}}',
  ],
  createMemoryArtifactAssetStore: [fixture, "{}"],
  createMemoryArtifactStore: [fixture, "{synthetic:false}"],
  createArtifactGeneratorRegistry: [fixture, "{synthetic:false}"],
  defineGithubWorkflowIdentity: [
    JSON.stringify(workflow),
    JSON.stringify({ ...workflow, ref: "main" }),
  ],
  githubCertificateIdentity: [
    JSON.stringify(workflow),
    JSON.stringify({ ...workflow, issuer: "PRIVATE_MARKER" }),
  ],
  createBlobSigningCommands: [
    JSON.stringify(blob),
    JSON.stringify({ ...blob, artifactPath: " -flag" }),
  ],
  createBlobVerificationCommand: [
    JSON.stringify(blob),
    JSON.stringify({ ...blob, artifactPath: "dist/" }),
  ],
  createImagePublicationCommands: [
    JSON.stringify(imageInput),
    JSON.stringify({ ...imageInput, sbomPath: "" }),
  ],
  createImageVerificationCommands: [
    JSON.stringify(imageInput),
    JSON.stringify({ ...imageInput, imageReference: "ghcr.io/org/app:latest" }),
  ],
  createSlsaProvenancePredicate: [
    JSON.stringify(predicate),
    JSON.stringify({
      ...predicate,
      invocationUrl: predicate.invocationUrl.replace("org", "someone"),
    }),
  ],
  createAudit: [
    "{sinks:[{append(){},flush(){}}],maxPending:1}",
    "{sinks:[{append:3}]}",
  ],
  "createAudit.append": ['{kind:"x",metadata:{}}', '{kind:"x",metadata:[]}'],
  memorySink: ["{max:1}", "{max:0}"],
  "memorySink.append": ['{at:0,kind:"x"}', '{kind:"x"}'],
  "memorySink.list": ["{since:0,limit:1}", "{until:-1}"],
  consoleSink: ['{stream:"error"}', '{stream:"warn"}'],
  bestEffort: ["{append(){}}", "{append(){},close:false}"],
  auditSinkDelivery: ["{append(){}}", "{append(){},bestEffort:true}"],
  createPostgresAuditSink: [
    '{sql:Object.assign(()=>[],{unsafe(){}}),table:"events"}',
    '{sql:3,table:"bad.table"}',
  ],
  "createPostgresAuditSink.list": ["{limit:10000}", "{limit:10001}"],
  createDrizzleAuditSink: drizzlePair,
  createBunSqlDrizzleAuditSink: drizzlePair,
  "createDrizzleAuditSink.list": listPair,
  "createBunSqlDrizzleAuditSink.list": listPair,
  getAuditPostgresSchemaSql: sqlPair,
  auditPostgresMigrationPlan: sqlPair,
  createS3AuditSink: [
    "{put(){},flushIntervalMs:2147483647}",
    "{put(){},flushIntervalMs:2147483648}",
  ],
  "createS3AuditSink.append": [
    '{at:8640000000000000,kind:"x"}',
    '{at:8640000000000001,kind:"x"}',
  ],
  "createS3AuditSink.resolve": [
    '{reviewId:"i",actor:"a",reason:"ok",decision:"retry"}',
    '{reviewId:"i",actor:"a",reason:"ok",decision:"ignore"}',
  ],
  auditObjectKey: [
    '{tenant:"t",destination:"d",eventId:"e"}',
    JSON.stringify({ tenant: "t", destination: "d", eventId: "é".repeat(170) }),
  ],
};
export const cases: Record<string, [string, string]> = {
  ...auditCases,
  ...platformCases,
  ...commerceCases,
  createA2aClient: [
    a2aClient,
    a2aClient.replace('tenant:"t"', 'tenant:"other"'),
  ],
  "createA2aClient.getTask": [
    '{id:"id",tenant:"t",historyLength:0}',
    '{id:"id",tenant:"other"}',
  ],
  "createA2aClient.cancelTask": ['{id:"id"}', '{id:""}'],
  createAgentReputation: [rep, rep.replace("sample:1", "sample:2")],
  validateAssessment: [
    args(assessment),
    args({ ...assessment, evidenceCount: 3 }),
  ],
  parseRegistryIndex: [
    args(snapshot),
    args({ ...snapshot, count: 2, agents: [record, record] }),
  ],
  parsePackageRegistryIndex: [
    args(packages),
    args(packages).replace("@absolutejs/", "@outside/"),
  ],
  createMcpClient: [mcpClient, mcpClient.replace("3647", "3648")],
  "createMcpClient.callTool": ['"read",{}', '"read",[]'],
  "createMcpClient.callToolAsTask": ['"read",{}', '" ",{}'],
  budgetedMcpTool: [budget, budget.replace("forbidden", "required")],
  validateCoazTool: [args(coaz), args(coaz).replace("token.sub", "")],
  createCoazRequest: [requestCoaz, requestCoaz.replace("()=>false", "false")],
  createAarpClient: [aarp, aarp.replace("policy.test", "policy.test/path")],
  "createAarpClient.submit": [
    '{endpoint:"https://policy.test/request"},{},"key"',
    '{endpoint:"https://other.test/request"},{},"key"',
  ],
  "createAarpClient.status": [
    '{status_endpoint:"https://policy.test/status"}',
    '{status_endpoint:"http://policy.test/status"}',
  ],
  createWebMcpEffectCatalog: [
    args(catalog),
    args(catalog).replace("update", "lookup"),
  ],
  "createWebMcpEffectCatalog.check": [
    '{name:"lookup",annotations:{readOnlyHint:true}}',
    '{name:"update",annotations:{readOnlyHint:true}}',
  ],
  validateWebMcpTool: [webTool, webTool.replace("Length:6", "Length:5")],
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
