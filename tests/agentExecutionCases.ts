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
export const cases: Record<string, [string, string]> = {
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
