const plan =
  "{tenant:'org',project:'app',environment:'prod',target:'db',revision:'v1',engine:'postgres',vault:'vault'}";
const authority =
  "{plan:" + plan + ",writerPublicKey:'one',drillPublicKey:'two',read(){}}";
const adapter =
  "{redirectUri:'app://login',storagePrefix:'a',launchUrlTimeoutMs:0}";
const client =
  "{redirectUri:'app://login',clientId:'demo',issuer:'https://example.org'}";
export const examples: [string, string, string, string, string][] = [
  [
    "auth-expo",
    "createAbsoluteExpoAuthClient",
    client,
    client.replace("https://", "http://"),
    "config",
  ],
  [
    "auth-expo",
    "createAbsoluteExpoAuthAdapters",
    adapter,
    adapter.replace(":'a'", ":'bad prefix'"),
    "config",
  ],
  [
    "eden",
    "normalizeOffsetPage",
    "{limit:100},{defaultLimit:1,maxLimit:10}",
    "{},{maxLimit:0}",
    "request,bounds",
  ],
  [
    "eden",
    "withResponseDeadline",
    "fetcher=>fetcher,{ms:1,methods:['GET']}",
    "false,{ms:1}",
    "fetcher,options",
  ],
  ["eden", "clampPageIndex", "0,1,1", "0,1,0", "index,total,size"],
  ["eden", "getPageCount", "0,1", "0,0", "total,size"],
  ["eden", "getPageRange", "0,1,0,0", "0,1,-1,0", "index,size,rows,total"],
  ["recovery", "binding", plan, plan.replace("postgres", "invalid"), "plan"],
  [
    "recovery",
    "createRecoveryAuthority",
    authority,
    authority.replace("'two'", "'one'"),
    "options",
  ],
  [
    "recovery",
    "managedRecovery",
    authority,
    authority.replace("read(){}", "read:false"),
    "options",
  ],
  [
    "recovery/schedules",
    "recoverySchedule",
    "{kind:'daily',agency:{tenant:'org',executor:'demo',durable:true,actor:actor,client:client,effects:['recover']},plan:" +
      plan +
      ",lookup(){},run(){},authorize(){},verifyReview(){},store:{durable:true,read(){},commit(){}}}",
    "{kind:'hourly'}",
    "options",
  ],
  [
    "doctor",
    "defineDiagnostics",
    "{contract:1,check(){}}",
    "{contract:2,check(){}}",
    "options",
  ],
  ["doctor", "diagnose", "{root:'.'}", "{root:0}", "options"],
  [
    "doctor",
    "listPackages",
    "{packages:['@absolutejs/voice']}",
    "{packages:[false]}",
    "options",
  ],
  [
    "doctor",
    "runDiagnostics",
    "{build:true,packages:['@absolutejs/compute']}",
    "{build:true,metadataOnly:true,packages:['@absolutejs/compute']}",
    "options",
  ],
  ["sync-automerge", "createAutomergeText", "'a',''", "'a',false", "replica"],
  ["sync-loro", "createLoroText", "'a','text'", "false", "replica"],
  ["sync-yjs", "createYjsText", "'a','text'", "'a',0", "replica"],
  [
    "engagement",
    "selectCompanyIdentity",
    "[],'A','example.org'",
    "[],'','example.org'",
    "companies,name,website",
  ],
  [
    "engagement",
    "companyIdentityMatch",
    "null,'A','example.org'",
    "null,'A',false",
    "company,name,website",
  ],
  [
    "dispatch-push-postgres",
    "inventoryLegacyDispatch",
    "runner,'cursor',1",
    "runner,'cursor',0",
    "runner,cursor,limit",
  ],
];
