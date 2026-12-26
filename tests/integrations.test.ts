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
      const dynamic = [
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
      methods: new Set(integrationMethods(from)),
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
