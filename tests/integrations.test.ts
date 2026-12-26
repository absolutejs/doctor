import { expect, test } from "bun:test";
import { inspectIntegration, integrationApis } from "../src/integrations.js";
import { visitCalls } from "../src/source.js";
import cases from "./integrationCases.js";

function check(path: string, name: string, inputs: string, production = true) {
  const from = "@absolutejs/" + path;
  const results: ReturnType<typeof inspectIntegration>[] = [];
  visitCalls(
    "app.ts",
    `import {${name} as use} from "${from}";use(${inputs})`,
    (call) => {
      const result = inspectIntegration(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "app" },
        from.split("/").slice(0, 2).join("/"),
        production,
      );
      if (result) results.push(result);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!.status;
}

for (const [path, name, good, bad, status = "ok"] of cases) {
  test(
    path + " " + name + " validates visible inputs without disclosing values",
    () => {
      expect(check(path, name, good)).toBe(status);
      expect(check(path, name, bad)).toBe("fail");
      // Two-argument operations require a second argument even with a dynamic first argument.
      const dynamic =
        name === "validateTrackingEvent"
          ? "catalog,event,version,payload"
          : [
                "executeArazzoWorkflow",
                "reservationExpiresAt",
                "verifyWishesWebhook",
              ].includes(name)
            ? "first,second,third"
            : [
                  "authorizeSiteAdmin",
                  "quantile",
                  "chooseWeightedEdition",
                  "allocateFixedKitPrice",
                  "toCsv",
                  "resolveTheme",
                  "normalizeOsvAdvisory",
                  "downloadAttachment",
                  "validateTenders",
                  "syncChatPage",
                  "checkAttachment",
                  "withSearchCache",
                  "createCandidateLedger",
                  "inferPsychographics",
                  "profileAffinity",
                ].includes(name)
              ? "config,dependency"
              : name === "applyBrowserHumanInput"
                ? "page,input,origin"
                : "config";
      expect(["skip", "warn"]).toContain(check(path, name, dynamic));
    },
  );
}
test("registered imports have matching fixtures", () => {
  const packages = new Set(
    cases.map(([path]) => "@absolutejs/" + path.split("/")[0]),
  );
  const registered = [...packages].flatMap((pkg) =>
    integrationApis(pkg).flatMap(([path, names]) =>
      names.map((name) => path + " " + name),
    ),
  );
  expect(registered.sort()).toEqual(
    cases.map(([path, name]) => "@absolutejs/" + path + " " + name).sort(),
  );
  expect(integrationApis("@absolutejs/search-other")).toEqual([]);
});

test("cohort and schema errors do not echo sensitive dimensions", () => {
  const schema = (dimensions: string, size: number) =>
    check(
      "analytics",
      "defineAnalyticsSchema",
      `{name:"a",measures:["count"],dimensions:${dimensions},minimumCohortSize:${size}}`,
    );
  expect(schema('["group"]', 2)).toBe("ok");
  expect(schema('["group"]', 1)).toBe("fail");
  expect(schema('["PRIVATE_MARKER.email"]', 2)).toBe("fail");
  expect(schema('["group","group"]', 2)).toBe("fail");
  expect(schema("[...fields]", 2)).toBe("skip");
});
test("production-only warnings respect host mode", () => {
  const input = "{logId:'test',verifyUpdateAuthorization(){}}";
  expect(
    check(
      "key-transparency-memory",
      "createMemoryKeyTransparencyProvider",
      input,
      false,
    ),
  ).toBe("ok");
  expect(
    check(
      "e2ee-webcrypto",
      "createWebCryptoEnvelopeProvider",
      "{resolveRecipientPrivateKey(){},allowExtractablePrivateKeys:true}",
    ),
  ).toBe("warn");
  expect(
    check(
      "esign-dropbox-sign",
      "dropboxSign",
      "{apiKey:'PRIVATE_MARKER',clientId:'id',webhookApiKey:'PRIVATE_MARKER',testMode:true}",
    ),
  ).toBe("warn");
});
test("invalid origins, account credentials and dynamic fields stay private", () => {
  for (const v of [
    "http://example.org",
    "https://example.org/path",
    "https://example.org/?key=PRIVATE_MARKER",
    "PRIVATE_MARKER",
  ])
    expect(
      check(
        "chat-matrix",
        "createMatrixChatAdapter",
        `{accessToken:"x",connectionId:"id",homeserver:"${v}"}`,
      ),
    ).toBe("fail");
  expect(
    check("attribution/reddit", "createRedditPixel", "{id:'pixel',consent:{}}"),
  ).toBe("fail");
  expect(check("scoped-state", "scopedState", "{PRIVATE_MARKER:data}")).toBe(
    "skip",
  );
});

const pool = (extra: string, prod = true) =>
  check(
    "browser-session",
    "createBrowserSessionPool",
    "{launch(){},authorize(){}, " + extra + "}",
    prod,
  );
test("browser limits match the launcher and pool, including both endpoints", () => {
  for (const settings of [
    "maximumSessions:20,lifetimeMs:1000",
    "maximumSessions:1,lifetimeMs:3600000",
  ])
    expect(pool(settings)).toBe("ok");
  for (const settings of [
    "maximumSessions:21",
    "lifetimeMs:999",
    "lifetimeMs:3600001",
    "onClosed:1",
    "now:0",
  ])
    expect(pool(settings)).toBe("fail");
  expect(pool("authorize:()=>true")).toBe("warn");
  expect(pool("authorize:()=>true", false)).toBe("ok");
  const launcher = (n: number) =>
    check(
      "browser-session/playwright",
      "createManagedChromiumLauncher",
      "{maximumResponseBytes:" + n + "}",
    );
  expect(launcher(1023)).toBe("fail");
  expect(launcher(33554432)).toBe("ok");
  expect(launcher(33554433)).toBe("fail");
});
test("human input requires an approved origin, bounded controls and a focus binding", () => {
  const input = (value: string, origin = "https://app.example") =>
    check(
      "browser-session/playwright",
      "applyBrowserHumanInput",
      "page," + value + "," + JSON.stringify(origin),
    );
  for (const v of [
    "{type:'click',x:1281,y:3}",
    "{type:'scroll',deltaY:2001}",
    "{type:'key',key:'PRIVATE_MARKER'}",
    "{type:'text',text:'PRIVATE_MARKER'}",
  ])
    expect(input(v)).toBe("fail");
  expect(input("{type:'key',key:'Enter'}", "https://app.example/path")).toBe(
    "fail",
  );
  expect(input("{type:'text',text:'PRIVATE_MARKER',focusId:'id'}")).toBe(
    "skip",
  );
  expect(input("{type:'scroll',deltaY:-2000}")).toBe("skip");
});
test("health names, omitted thresholds and termination monitoring", () => {
  const health = (opts: string) =>
    check(
      "browser-session/health",
      "createBrowserSessionHealthChecks",
      "{metrics(){}}," + opts,
    );
  expect(health("{exclude:['browser_session_termination']}")).toBe("warn");
  expect(health("{describe:{PRIVATE_MARKER:{}}}")).toBe("fail");
  expect(health("{now:true}")).toBe("fail");
  expect(health("{exclude:settings}")).toBe("skip");
  expect(health("{graceMs:0,windowMs:1}")).toBe("ok");
});
test("HeavyJob rejects oversized credentials and unbounded or fractional transport options", () => {
  const client = (id: string, extra: string) =>
    check(
      "hcss",
      "createHcssClient",
      "{clientId:" +
        JSON.stringify(id) +
        ",clientSecret:'PRIVATE_MARKER'," +
        extra +
        "}",
    );
  expect(client("a".repeat(4096), "maxItems:1,maxPages:1")).toBe("ok");
  expect(client("a".repeat(4097), "")).toBe("fail");
  for (const field of [
    "maxResponseBytes:0",
    "timeoutMs:0.5",
    "maxItems:-1",
    "fetch:false",
    "maxPages:0",
  ])
    expect(client("ok", field)).toBe("fail");
});
test("job source upper limits and EU board rules", () => {
  const source = (limits: string) =>
    check("job-sources", "createJobSource", "{fetch(){}," + limits + "}");
  expect(
    source(
      "maxPages:100,maxJobs:10000,timeoutMs:120000,maxResponseBytes:33554432",
    ),
  ).toBe("ok");
  for (const v of [
    "maxJobs:10001",
    "timeoutMs:120001",
    "maxPages:101",
    "maxResponseBytes:33554433",
  ])
    expect(source(v)).toBe("fail");
  expect(
    check(
      "job-sources",
      "validateJobBoard",
      "{provider:kind,board:'abc',region:'eu'}",
    ),
  ).toBe("skip");
});
test("realm IDs, line amounts and leap days", () => {
  for (const realm of ["tenant", "1".repeat(31), "+1"])
    expect(
      check(
        "quickbooks",
        "createQuickBooksClient",
        "{environment:'production',accessToken(){},realmId:'" + realm + "'}",
      ),
    ).toBe("fail");
  const bill = cases.find((c) => c[1] === "billPayload")![2];
  for (const invalid of [
    bill.replace("2024", "2023"),
    bill.replace("1.00", "0.00"),
    bill.replace("1.00", "1.0"),
    bill.replace("accountId:'1'", "accountId:'PRIVATE_MARKER'"),
  ])
    expect(check("quickbooks", "billPayload", invalid)).toBe("fail");
});
test("Procore project settings, duplicate uploads and sandbox warnings", () => {
  const client = "{environment:'sandbox',accessToken(){}}";
  expect(check("procore", "createProcoreClient", client)).toBe("warn");
  expect(check("procore", "createProcoreClient", client, false)).toBe("ok");
  const log = cases.find((c) => c[1] === "deliveryLogPayload")![2].slice(0, -1);
  const id = "0".repeat(26);
  expect(
    check(
      "procore",
      "deliveryLogPayload",
      log + ",uploadIds:['" + id + "','" + id + "']}",
    ),
  ).toBe("fail");
});
const invalidOptions = [
  [
    "arazzo",
    "createArazzoHttpActionProjection",
    "{openapiUrl:'/spec',title:'a',version:'1',actions:[],security:{}}",
  ],
  [
    "attach",
    "checkAttachment",
    "{name:'x.png',size:5},{maxBytes:4,extensions:['.png']}",
  ],
  [
    "audience-audiense",
    "audienseSource",
    "{clientId:'a',clientSecret:'b',baseUrl:'https://PRIVATE_MARKER@example.com'}",
  ],
  [
    "audit-elysia",
    "auditElysia",
    "{audit:{append(){}},requestIdHeader:'invalid header'}",
  ],
  [
    "calendar/google",
    "createGoogleCalendarReader",
    "{accessToken:'PRIVATE_MARKER',signal:1}",
  ],
  [
    "commerce-operations",
    "createWebhookDeliveryAdapter",
    "{id:'a',url:'file:///PRIVATE_MARKER'}",
  ],
  [
    "commerce-wishes",
    "createWishesPayment",
    "{privateKey:'PRIVATE_MARKER',publicKey:'PRIVATE_MARKER'}",
  ],
  [
    "insights/browser",
    "createBrowserTracker",
    "{enabled(){},transport(){},storage:{getItem(){}}}",
  ],
  [
    "performance/client",
    "startResourceTiming",
    "{endpoint:'javascript:void(0)'}",
  ],
  [
    "product-analytics/client",
    "startWorkflowTracking",
    "{endpoint:'//example.org',resolveWorkflow(){}}",
  ],
  ["search/health", "createSearchHealthChecks", "{warnShare:1.1}"],
  [
    "support/health",
    "createSupportHealthChecks",
    "{database:{db:connection,answerWithinMs:0}}",
  ],
  [
    "tour",
    "useSpotlight",
    "{steps(){},controller:tour,onClose(){},ready:true}",
  ],
  [
    "vulnerabilities",
    "createVulnerabilityEvidence",
    "{asset:{id:'demo',kind:'container'},scan:input,policy:{maximums:{high:-1}}}",
  ],
  ["vulnerabilities-ubuntu", "createUbuntuAdapter", "{components:[]}"],
  [
    "vulnerabilities-witness",
    "createEvidenceWitnessService",
    "{origin:'http://example.org',store:db,signingState:state,loadSigningState(){},storeSigningState(){}}",
  ],
  ["vulnerabilities-epss", "createEpssAdapter", "{cves:[]}"],
  ["vulnerabilities-osv", "createOsvAdapter", "{queries:[]}"],
] as const;
for (const [path, api, input] of invalidOptions)
  test(path + " rejects invalid package-specific configuration", () =>
    expect(check(path, api, input)).toBe("fail"),
  );

import {
  integrationMethods,
  integrationArguments,
} from "../src/packageChecks.js";
function client(pkg: string, factory: string, method: string, args: string) {
  const from = "@absolutejs/" + pkg;
  const found: string[] = [];
  visitCalls(
    "file.ts",
    `import {${factory} as make} from "${from}"; const c=make(opts); c.${method}(${args})`,
    (call) => {
      if (!call.method) return;
      const result = inspectIntegration(
        call,
        { file: "file.ts", line: 1, label: "test", id: "1", path: "file.ts" },
        from,
        true,
      );
      if (result) {
        expect(JSON.stringify(result)).not.toContain("PRIVATE_MARKER");
        found.push(result.status);
      }
    },
    {
      methods: new Set(
        integrationMethods(from.split("/").slice(0, 2).join("/")),
      ),
      optionsArguments: integrationArguments,
    },
  );
  expect(found).toHaveLength(1);
  return found[0];
}
test("pool methods check the actor, owner, origin and work callback", () => {
  const invoke = (method: string, params: string) =>
    client("browser-session", "createBrowserSessionPool", method, params);
  const scope =
    "'owner',{ownerId:'owner',accountRef:'a',resourceRef:'b',serviceOrigin:'https://example.com'}";
  expect(invoke("create", scope)).toBe("ok");
  expect(invoke("create", scope.replace("owner", "PRIVATE_MARKER"))).toBe(
    "fail",
  );
  expect(invoke("create", scope.replace(".com", ".com:8443"))).toBe("fail");
  expect(invoke("create", "actor,scope")).toBe("skip");
  for (const op of ["interact", "verify"]) {
    expect(invoke(op, "'actor','id',async()=>{}")).toBe("ok");
    expect(invoke(op, "'actor','id',false")).toBe("fail");
  }
  for (const op of ["inspect", "close"])
    expect(invoke(op, "'actor',''")).toBe("fail");
});
test("client methods are scoped to the actual factory", () => {
  for (const method of integrationMethods("@absolutejs/hcss")) {
    const invoke = (id: string) =>
      client("hcss", "createHcssClient", method, id);
    expect(invoke("'00000000-0000-0000-0000-000000000000'")).toBe("ok");
    expect(invoke("id")).toBe("skip");
    expect(invoke("'PRIVATE_MARKER'")).toBe("fail");
  }
  expect(
    client(
      "job-sources",
      "createJobSource",
      "list",
      "{board:'demo',provider:'ashby',region:'eu'}",
    ),
  ).toBe("fail");
  expect(
    client(
      "job-sources",
      "createJobSource",
      "list",
      "{board:'demo',provider:'lever',region:'eu'}",
    ),
  ).toBe("ok");
  expect(client("job-sources", "createJobSource", "list", "board")).toBe(
    "skip",
  );
});
test("QuickBooks client checks bill input and retry ID independently", () => {
  const invoke = (method: string, args: string) =>
    client("quickbooks", "createQuickBooksClient", method, args);
  const bill = cases.find((c) => c[1] === "billPayload")![2];
  expect(invoke("createBill", bill + ",'a-1'")).toBe("ok");
  expect(invoke("createBill", "bill,'PRIVATE_MARKER'")).toBe("fail");
  expect(invoke("createBill", bill.replace("1.00", "-1.00") + ",'a-1'")).toBe(
    "fail",
  );
  expect(invoke("reference", "'Vendor','abc'")).toBe("fail");
  expect(invoke("catalog", "'Vendor',100001")).toBe("fail");
  expect(invoke("getBill", "'123'")).toBe("ok");
  expect(invoke("getBillState", "id")).toBe("skip");
});
test("Procore validates the third delivery and upload argument", () => {
  const invoke = (method: string, args: string) =>
    client("procore", "createProcoreClient", method, args);
  const log = cases.find((c) => c[1] === "deliveryLogPayload")![2];
  expect(invoke("createDeliveryLog", "'1','2'," + log)).toBe("ok");
  expect(
    invoke("createDeliveryLog", "'1','2'," + log.replace("23", "24")),
  ).toBe("fail");
  expect(invoke("deliveryLogs", "'1','2','2025-02-29'")).toBe("fail");
  expect(
    invoke(
      "uploadFile",
      "'1','2',{name:'PRIVATE_MARKER.exe',bytes:data,contentType:'application/octet-stream'}",
    ),
  ).toBe("fail");
  expect(
    invoke(
      "uploadFile",
      "'1','2',{name:'a.pdf',bytes:data,contentType:'application/pdf'}",
    ),
  ).toBe("skip");
  expect(invoke("projects", "'1'")).toBe("ok");
  expect(invoke("vendors", "'1','0'")).toBe("fail");
});

test("Arazzo requires authorization unless explicitly waived and validates scope entries", () => {
  const run = (opts: string, prod = true) =>
    check("arazzo", "executeArazzoWorkflow", "doc,'pay'," + opts, prod);
  expect(run("{adapter:{executeOperation(){}},allowUnreviewed:true}")).toBe(
    "warn",
  );
  expect(
    run("{adapter:{executeOperation(){}},allowUnreviewed:true}", false),
  ).toBe("skip");
  expect(run("{adapter:{executeOperation(){},authorize(){}},maxSteps:0}")).toBe(
    "fail",
  );
  expect(run("{adapter:runtime}")).toBe("skip");
  const project = cases.find(
    (c) => c[1] === "createArazzoHttpActionProjection",
  )![2];
  expect(
    check(
      "arazzo",
      "createArazzoHttpActionProjection",
      project.slice(0, -1) +
        ",security:{schemeName:'api',scopes:{PRIVATE_MARKER:false},authorizationUrl:'https://auth.example',tokenUrl:'https://auth.example/token'}}",
    ),
  ).toBe("fail");
  expect(
    check(
      "arazzo",
      "discoverArazzo",
      "'http://localhost:8888/doc',{maxBytes:5}",
    ),
  ).toBe("ok");
});
test("attachment destinations and credential sharing", () => {
  expect(
    check(
      "attach",
      "downloadAttachment",
      "'https://example.org/a','a',{credentials:'include'}",
    ),
  ).toBe("warn");
  expect(check("attach", "loadScript", "'https://example.org/script.js'")).toBe(
    "warn",
  );
  expect(check("attach", "loadScript", "'//external.example/script.js'")).toBe(
    "fail",
  );
  expect(check("attach", "downloadAttachment", "source,'file'")).toBe("skip");
});
test("Audiense identifies per-reference baseline overrides without revealing them", () => {
  const invoke = (method: string, args: string) =>
    client("audience-audiense", "audienseSource", method, args);
  expect(
    invoke("affinities", "{id:'a',meta:{baselineId:'PRIVATE_MARKER'}}"),
  ).toBe("ok");
  expect(invoke("getAudience", "{id:'a',meta:{baselineId:''}}")).toBe("fail");
  expect(invoke("overlap", "ref,{id:'b',meta:{influencersId:1}}")).toBe("fail");
  expect(invoke("affinities", "ref")).toBe("skip");
});
test("Elysia keeps credentials out of request IDs and flags disabled auditing", () => {
  const plugin = (extra: string) =>
    check(
      "audit-elysia",
      "auditElysia",
      "{audit:{append(){}},actor(){}, " + extra + "}",
    );
  expect(plugin("requestIdHeader:'Authorization'")).toBe("fail");
  expect(plugin("requestIdHeader:null")).toBe("ok");
  expect(plugin("correlateOtelTraceId:true")).toBe("skip");
  expect(plugin("exclude:()=>true")).toBe("warn");
});
test("calendar sync filters, lease bounds and stops", () => {
  const read = (arg: string) =>
    client("calendar/google", "createGoogleCalendarReader", "listEvents", arg);
  const watch = (arg: string) =>
    client(
      "calendar/google",
      "createGoogleCalendarWatchClient",
      "watchEvents",
      arg,
    );
  expect(read("{pageToken:'p',syncToken:'s',maxResults:2500}")).toBe("ok");
  expect(read("{maxResults:2501}")).toBe("fail");
  expect(
    read("{syncToken:'PRIVATE_MARKER',timeMin:'2026-01-01T00:00:00Z'}"),
  ).toBe("fail");
  expect(
    read("{timeMin:'2026-01-02T00:00:00Z',timeMax:'2026-01-01T00:00:00Z'}"),
  ).toBe("fail");
  expect(read("opts")).toBe("skip");
  for (const ttl of [59, 60, 604800, 604801])
    expect(
      watch(
        "{id:'c',token:'PRIVATE_MARKER',address:'https://example.org/events',ttlSeconds:" +
          ttl +
          "}",
      ),
    ).toBe(ttl === 59 || ttl === 604801 ? "fail" : "ok");
  expect(
    client(
      "calendar/google",
      "createGoogleCalendarWatchClient",
      "stop",
      "{id:'c'}",
    ),
  ).toBe("fail");
  expect(
    client(
      "calendar/providers",
      "createCalendarPublisher",
      "publish",
      "{title:'e',key:'11111111-1111-1111-1111-111111111111',date:'2025-02-29'}",
    ),
  ).toBe("fail");
});
test("tender coverage and reservation selection", () => {
  const pay = (v: string) =>
    check("commerce-operations", "validateTenders", "100," + v);
  expect(pay("[{amountCents:200,kind:'cash'}]")).toBe("ok");
  expect(pay("[{amountCents:total,kind:'cash'}]")).toBe("skip");
  expect(pay("[]")).toBe("fail");
  expect(pay("[{amountCents:1.2,kind:'cash'}]")).toBe("fail");
  expect(
    check(
      "commerce-operations",
      "reservationExpiresAt",
      "created,'unknown',policy",
    ),
  ).toBe("fail");
});
test("Wishes verifies raw input and order amounts", () => {
  const invoke = (method: string, v: string) =>
    client("commerce-wishes", "createWishesPayment", method, v);
  expect(
    check(
      "commerce-wishes",
      "verifyWishesWebhook",
      "JSON.stringify(parsed),header,key",
    ),
  ).toBe("fail");
  expect(invoke("verifySale", "{orderId:'ref',amountCents:0}")).toBe("ok");
  expect(invoke("verifyDecline", "{orderId:'bad id',amountCents:50}")).toBe(
    "fail",
  );
  expect(invoke("refundTransaction", "'transaction','key',-5")).toBe("fail");
  expect(
    invoke(
      "createTokenizedCheckout",
      "{paymentToken:'PRIVATE_MARKER',idempotencyKey:'key',amountCents:5,currency:'EUR',totals:{taxCents:0,shippingCents:0}}",
    ),
  ).toBe("fail");
  expect(invoke("verifySale", "order")).toBe("skip");
});
test("Insights gating and scalar property checks", () => {
  expect(
    check(
      "insights/browser",
      "createBrowserTracker",
      "{enabled:()=>true,transport(){}}",
    ),
  ).toBe("warn");
  expect(
    client(
      "insights/browser",
      "createBrowserTracker",
      "track",
      "'view',{ok:true,count:2}",
    ),
  ).toBe("ok");
  expect(
    client(
      "insights/browser",
      "createBrowserTracker",
      "track",
      "'view',{PRIVATE_MARKER:{}}",
    ),
  ).toBe("fail");
  expect(
    client("insights/browser", "createBrowserTracker", "track", "'view',props"),
  ).toBe("skip");
});
test("performance rollup checks callback elements and route identifiers", () => {
  for (const [extra, status] of [
    ["[async()=>{}]", "skip"],
    ["[false]", "fail"],
    ["[callback]", "skip"],
  ] as const)
    expect(
      check(
        "performance",
        "startPerformanceRollup",
        "db,{alsoRun:" + extra + "}",
      ),
    ).toBe(status);
  expect(
    check(
      "performance",
      "routeShape",
      "'/test',{idPatterns:['PRIVATE_MARKER']}",
    ),
  ).toBe("fail");
});
test("product analytics follows the imported catalog builder with exact event versions", () => {
  const from = "@absolutejs/product-analytics";
  const report: string[] = [];
  visitCalls(
    "test.ts",
    `import {defineTrackingCatalog as define,validateTrackingEvent as validate} from "${from}";
 const catalog=define([{event:'visit',version:2,fields:{count:{required:true,kind:'number',minimum:1}}}]);
 validate(catalog,'visit',1,{count:1});
 validate(catalog,'visit',2,{count:2});
 validate(catalog,'visit',2,{count:0});
 validate(catalog,'visit',2,{});
 validate(catalog,'visit',2,props);`,
    (call) => {
      if (call.name === "validateTrackingEvent")
        report.push(
          inspectIntegration(
            call,
            {
              file: "test.ts",
              path: "test.ts",
              line: 1,
              label: "test",
              id: "0",
            },
            from,
            true,
          )!.status,
        );
    },
  );
  expect(report).toEqual(["fail", "ok", "fail", "fail", "skip"]);
});
test("public readers require valid policy and redirect options", () => {
  for (const api of ["mapWebsite", "readWebpage"]) {
    const read = (opts: string) =>
      check("search/web", api, "{url:'https://example.org'," + opts + "}");
    expect(read("robots:{userAgent:'reader',allows(){}}")).toBe("fail");
    expect(
      read(
        "robots:policy,allowedRedirectOrigins:['https://PRIVATE_MARKER@example.org']",
      ),
    ).toBe("fail");
    expect(read("robots:policy")).toBe("skip");
    expect(read("")).toBe("warn");
  }
});
test("requester projections use complete records", () => {
  expect(check("support", "forRequesterTicket", "{fix:null}")).toBe("skip");
  expect(check("support", "forRequesterMessage", "{}")).toBe("fail");
  expect(check("support", "forRequesterTicket", "[]")).toBe("fail");
});
test("Tour controllers and registries check handlers", () => {
  for (const api of ["useTourActions", "useTourConditions"]) {
    expect(client("tour", api, "register", "'next',()=>true")).toBe("ok");
    expect(client("tour", api, "registerAll", "{PRIVATE_MARKER:1}")).toBe(
      "fail",
    );
    expect(client("tour", api, "resolve", "name")).toBe("skip");
  }
  expect(
    check("tour", "useTourDemo", "{demo:[],live(){},controller:{start(){}}}"),
  ).toBe("fail");
});
test("feed freshness, stores and evidence verification", () => {
  expect(
    check(
      "vulnerabilities",
      "syncFeed",
      "{store:db,adapter:feed,maxStaleMs:-1}",
    ),
  ).toBe("fail");
  expect(
    check(
      "vulnerabilities/scan",
      "scanProject",
      "{root:'.',sourceTimeBudgetMs:0}",
    ),
  ).toBe("fail");
  expect(
    check(
      "vulnerabilities/evidence-bundle",
      "verifyVulnerabilityEvidenceBundle",
      "{bundle:data,trustedKeys:[]}",
    ),
  ).toBe("warn");
  expect(
    check(
      "vulnerabilities/evidence-bundle",
      "verifyVulnerabilityEvidenceBundle",
      "{bundle:data,trustedKeys:[key]}",
    ),
  ).toBe("skip");
});
test("witness schema handle, key timestamps and rotation age", () => {
  const invoke = (arg: string) =>
    client(
      "vulnerabilities-witness",
      "createEvidenceWitnessService",
      "maintain",
      arg,
    );
  expect(invoke("{maxKeyAgeMs:1}")).toBe("ok");
  expect(invoke("{maxKeyAgeMs:0}")).toBe("fail");
  expect(invoke("policy")).toBe("skip");
  expect(
    check(
      "vulnerabilities-witness/postgres",
      "ensurePostgresEvidenceWitnessSchema",
      "{}",
    ),
  ).toBe("fail");
  expect(
    check(
      "vulnerabilities-witness",
      "rotateEvidenceWitnessSigningState",
      "state,'bad'",
    ),
  ).toBe("fail");
});

test("script attributes cannot replace the reviewed source", () => {
  expect(
    check("attach", "loadScript", "'/local.js',{SRC:'PRIVATE_MARKER'}"),
  ).toBe("fail");
  expect(check("attach", "loadScript", "'/local.js',attributes")).toBe("skip");
});
test("dynamic field constraints require host review even when a value is visible", () => {
  const validate = (constraint: string) =>
    check(
      "product-analytics",
      "validateTrackingEvent",
      "[{event:'e',version:1,fields:{name:{kind:'string'," +
        constraint +
        "}}}],'e',1,{name:'a'}",
    );
  expect(validate("maximum:limit")).toBe("skip");
  expect(validate("values:allowed")).toBe("skip");
  expect(validate("values:['b']")).toBe("fail");
  expect(validate("values:['a']")).toBe("ok");
});

import { clientCases } from "./clientCases.js";
for (const [path, factory, method, good, bad] of clientCases) {
  test(
    path + " " + factory + "." + method + " binds only to its own client",
    () => {
      const from = "@absolutejs/" + path;
      const results: ReturnType<typeof inspectIntegration>[] = [];
      visitCalls(
        "app.ts",
        `import {${factory} as setup} from "${from}";
 const client=setup(config);client.${method}(${good});client.${method}(${bad});client.${method}(...args);
 function unrelated(client){client.${method}(${bad})}`,
        (call) => {
          if (!call.method) return;
          const result = inspectIntegration(
            call,
            { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "app" },
            from,
            true,
          );
          if (result) results.push(result);
        },
        { methods: new Set(integrationMethods(from)) },
      );
      expect(results.map((r) => r?.status)).toEqual(["ok", "fail", "skip"]);
      expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
    },
  );
}
test("production warnings follow provider policy", () => {
  const oauth =
    "{clientId:'a',clientSecret:'PRIVATE_MARKER',environment:'sandbox'}";
  for (const prod of [false, true]) {
    const status = prod ? "warn" : "ok";
    expect(check("esign-docusign", "docusignOAuth", oauth, prod)).toBe(status);
    expect(
      check(
        "e2ee-webcrypto",
        "generateWebCryptoRecipientKeyPair",
        "true",
        prod,
      ),
    ).toBe(status);
    expect(
      check(
        "machines-bridge",
        "connectBridge",
        "{server:'ws://example.org',token:'PRIVATE_MARKER'}",
        prod,
      ),
    ).toBe(status);
  }
  expect(
    check(
      "esign-docusign",
      "docusign",
      "{accountId:'a',baseUri:'https://docusign.net.example.org',accessToken:'PRIVATE_MARKER',hmacSecrets:['secret']}",
    ),
  ).toBe("fail");
});
test("offline boundaries and dynamic values stay distinct", () => {
  for (const n of [200, 201])
    expect(
      check(
        "marketplace",
        "assertIdempotencyKey",
        JSON.stringify("a".repeat(n)),
      ),
    ).toBe(n === 200 ? "ok" : "fail");
  expect(check("reports", "toCsv", "['A'],[[1,2]]")).toBe("warn");
  expect(
    check(
      "vue-composables",
      "useOffsetPagination",
      "{total:()=>0,pageSize:ref(1)}",
    ),
  ).toBe("skip");
  expect(check("scoped-state", "scopedState", "{x:{value:()=>0}}")).toBe(
    "fail",
  );
  expect(
    check(
      "key-transparency",
      "createKeyTransparencyClient",
      "{provider:source,store:db,maxEvidenceAgeMs:0}",
    ),
  ).toBe("skip");
  expect(
    check(
      "vulnerabilities-epss",
      "createEpssAdapter",
      "{cves:['CVE-2026-1234'],date:'2026-02-29'}",
    ),
  ).toBe("fail");
  expect(
    check(
      "e2ee-mls",
      "createMlsMessagingProvider",
      "{authenticationService:{},stateProtection:{seal(){},open(){}}}",
    ),
  ).toBe("fail");
  expect(
    check(
      "key-transparency-memory",
      "createMemoryKeyTransparencyProvider",
      "{logId:'log',verifyUpdateAuthorization(){},now:0}",
    ),
  ).toBe("fail");
  expect(
    check(
      "chat",
      "syncChatPage",
      "{account:{provider:'matrix',connectionId:'c'},listMessages(){},listConversations(){},readChanges:false},store",
    ),
  ).toBe("fail");
  expect(
    check(
      "audience",
      "profileAffinity",
      "{posts:[42]},{generateObject(){},embed(){}}",
    ),
  ).toBe("fail");
  expect(check("partnership", "createCandidateLedger", "store,policy,0")).toBe(
    "fail",
  );
});
