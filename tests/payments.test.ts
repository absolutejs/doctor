import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectPayments } from "../src/payments.js";

function scan(
  from: string,
  api: string,
  args: string,
  prod = true,
  version?: string,
) {
  const pkg = "@absolutejs/" + from;
  const checks: ReturnType<typeof inspectPayments>[] = [];
  visitCalls(
    "app.ts",
    "import {" + api + ' as use} from "' + pkg + '";use(' + args + ")",
    (call) => {
      const row = inspectPayments(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "a", label: "sample" },
        pkg.split("/").slice(0, 2).join("/"),
        prod,
        version,
      );
      if (row) checks.push(row);
    },
  );
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!;
}
test("funding capability and reconciliation are checked separately", () => {
  expect(
    scan(
      "agent/wallet",
      "createWallet",
      "{withFundingTransaction(){}}",
      true,
      "0.40.0",
    ).detail,
  ).toContain("Upgrade");
  expect(
    scan(
      "wallet",
      "createWallet",
      "{withFundingTransaction(){}}",
      true,
      "0.12.0",
    ).status,
  ).toBe("ok");
  expect(scan("wallet", "createWallet", "store").status).toBe("skip");
  const secret = "PRIVATE_MARKER".repeat(3);
  const opts =
    '{stripe:client,webhookSecret:"' +
    secret +
    '",endpointId:"we_test",endpointUrl:"https://shop.test/events",livemode:true';
  expect(
    scan(
      "wallet-stripe",
      "createStripeWalletReconciler",
      opts + ',receiptSecret:"' + secret + '"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "wallet-stripe",
      "createStripeWalletReconciler",
      opts.replace("livemode:true", "livemode:false") + "}",
    ).status,
  ).toBe("fail");
  expect(
    scan("wallet-stripe", "createStripeWalletReconciler", opts + "}").detail,
  ).toContain("receiptSecret");
});
test("production highlights old delayed-payment handling and unsafe webhook configuration", () => {
  expect(
    scan(
      "commerce-stripe",
      "createStripePayment",
      "{secretKey:key,webhookSecret:secret}",
      true,
      "0.25.1-beta.16",
    ).detail,
  ).toContain("Upgrade");
  const service =
    "{enabled:true,db,credentialAvailable:auth,paymentFor:adapter}";
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontPaymentService",
      service,
      true,
      "0.40.1-beta.66",
    ).detail,
  ).toContain("Upgrade");
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontPaymentService",
      service.replace("db", "webhookReconciliationEnabled:true,db"),
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "commerce-square",
      "createSquareTerminal",
      '{accessToken:"PRIVATE_MARKER",webhookUrl:"https://shop.test/hook"}',
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "mcp",
      "createCheckoutHandoffTool",
      '{origin:"javascript:PRIVATE_MARKER",issue(){}}',
    ).status,
  ).toBe("fail");
  expect(
    scan("agent/mcp", "createPurchaseStatusTool", "{read(){}}").status,
  ).toBe("ok");
});

test("NMI supports query-only profiles and rejects unsafe origins without disclosing inputs", () => {
  const args =
    '{profile:{gatewayBase:"https://shop.test",features:["query"]},queryKey:"PRIVATE_MARKER"}';
  expect(scan("commerce-nmi", "createNmiPayment", args, false).status).toBe(
    "ok",
  );
  expect(scan("commerce-nmi", "createNmiPayment", args).status).toBe("warn");
  for (const bad of [
    args.replace("shop.test", "shop.test/path"),
    args.replace("shop.test", "user@shop.test"),
    args.replace("query", "unknown"),
    args.replace("PRIVATE_MARKER", ""),
  ])
    expect(scan("commerce-nmi", "createNmiPayment", bad).status).toBe("fail");
  expect(
    scan(
      "commerce-nmi",
      "verifyNmiSignature",
      "JSON.stringify(body),signature,secret",
    ).status,
  ).toBe("fail");
  expect(
    scan("commerce-nmi", "verifyNmiSignature", "payload,signature,secret")
      .status,
  ).toBe("skip");
});
test("checkout reconciliation requires a reader and separate recovery authorization", () => {
  const args = "{db,readerFor(){},allowRecovery:true}";
  expect(
    scan("commerce/drizzle", "createStorefrontPaymentReconciliation", args)
      .status,
  ).toBe("warn");
  for (const bad of [
    "{db}",
    args.replace("true", "1"),
    args.replace("db", "db,stalledAfterMs:0"),
  ])
    expect(
      scan("commerce/drizzle", "createStorefrontPaymentReconciliation", bad)
        .status,
    ).toBe("fail");
});

test("fulfillment checks require the correct installation, worker and receipt configuration", () => {
  const config =
    "{db,credentialAvailable:check,providerFor:load,prepare:make,enabled:true}";
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontFulfillmentService",
      config,
      true,
      "0.40.1-beta.68",
    ).detail,
  ).toContain("Upgrade");
  expect(
    scan(
      "commerce/drizzle",
      "createStorefrontFulfillmentService",
      config.replace("db", "db,leaseMs:0"),
    ).status,
  ).toBe("fail");
  const dubow =
    '{userId:3,password:"PRIVATE_MARKER"},{customerId:1,contactId:2,shipMethod:"UPS",procurementType:"Contract"}';
  expect(
    scan(
      "commerce-dubow",
      "createDubowFulfillment",
      dubow,
      false,
      "0.2.0-beta.3",
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "commerce-dubow",
      "createDubowFulfillment",
      dubow,
      false,
      "0.2.0-beta.2",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "commerce-dubow",
      "createDubowFulfillment",
      dubow.replace("Contract", "guess"),
    ).status,
  ).toBe("fail");
  const procurement =
    '{id:"partner",token:"PRIVATE_MARKER",url:"https://supplier.test/orders",statusUrl:"https://supplier.test/status"}';
  expect(
    scan(
      "commerce-operations-procurement",
      "createHttpProcurementAdapter",
      procurement,
      false,
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "commerce-operations-procurement",
      "createHttpProcurementAdapter",
      procurement.replace("supplier.test/status", "other.test/status"),
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "commerce-customcat",
      "createCustomCatFulfillment",
      '{apiKey:"PRIVATE_MARKER",sandbox:true}',
    ).status,
  ).toBe("warn");
  expect(
    scan(
      "commerce-easypost",
      "createEasyPostProvider",
      '{apiKey:"PRIVATE_MARKER"}',
    ).status,
  ).toBe("warn");
});

test("inventory checks apply to selected deny variants and bounded holds", () => {
  for (const hold of ["0", "86400001", "0.5"]) {
    expect(
      scan(
        "commerce/drizzle",
        "createStorefrontPaymentService",
        "{db,paymentFor:load,credentialAvailable:auth,inventoryHoldMs:" +
          hold +
          "}",
      ).detail,
    ).toContain("inventoryHoldMs");
  }
  const input =
    '{input:[{listingId:"l",variantId:"PRIVATE_MARKER",quantity:1}],storefront:{listings:[{listing:{id:"l"},variants:[{id:"PRIVATE_MARKER",inventoryPolicy:"deny",inventoryQuantity:0}]}]},successUrl:success,cancelUrl:cancel,idempotencyKey:key}';
  const direct = scan("commerce", "createStorefrontCheckout", input);
  expect(direct.status).toBe("fail");
  expect(direct.detail).toContain("reservations");
  for (const policy of ["external", "continue"])
    expect(
      scan(
        "commerce",
        "createStorefrontCheckout",
        input.replace("deny", policy),
      ).detail,
    ).not.toContain("inventory");
});

test("discount diagnostics keep codes private and reject ambiguous benefits", () => {
  expect(
    scan("commerce", "discountAmountCents", "{percentOff:25,amountOff:10},300")
      .status,
  ).toBe("fail");
  expect(
    scan(
      "commerce",
      "discountAmountCents",
      "{percentOff:25,amountOff:null},300",
    ).status,
  ).toBe("ok");
  expect(
    scan(
      "commerce",
      "isDiscountValid",
      "{code:'PRIVATE_MARKER',percentOff:null,amountOff:10,usedCount:1,maxUses:1,expiresAt:10},10",
    ).detail,
  ).toContain("expired");
  expect(
    scan(
      "commerce",
      "createStorefrontCheckout",
      "{discountCode:'PRIVATE_MARKER'}",
    ).detail,
  ).toContain("reserve discounts");
});

test("gift card data stays private and requires a durable checkout", () => {
  const row = scan(
    "commerce",
    "createStorefrontCheckout",
    '{giftCard:{code:"PRIVATE_MARKER",limitCents:0}}',
  );
  expect(row.status).toBe("fail");
  expect(row.detail).toContain("giftCard.limitCents");
  expect(row.detail).toContain("Reserve gift cards");
});
test("versioned invoice settings validate quantities, periods, currencies and tiers", () => {
  const preview = (value: string) =>
    scan("billing", "computeInvoice", value, true, "0.24.0").status;
  const plan =
    '{name:"PRIVATE_MARKER",currency:"usd",pricedDimensions:{r:{perUnitMicros:0.29}}}';
  const good =
    '{tenant:"test",period:{start:0,end:2},currency:"USD",usage:{r:0},plan:' +
    plan +
    "}";
  expect(preview(good)).toBe("ok");
  for (const bad of [
    good.replace("r:0", ""),
    good.replace("r:0", "r:-1"),
    good.replace("end:2", "end:0"),
    good.replace("USD", "eur"),
    good.replace("0.29", "-1"),
    good.replace("0.29", "1,unit:0"),
    good.replace("0.29", "1,price:()=>1"),
  ])
    expect(preview(bad)).toBe("fail");
  const tier = plan.replace(
    "perUnitMicros:0.29",
    "tiers:[{upTo:2,perUnitMicros:1},{upTo:Infinity,perUnitMicros:0}]",
  );
  const price = (value: string) =>
    scan("billing", "createPlan", value, true, "0.24.0").status;
  expect(price(tier)).toBe("ok");
  expect(price(tier.replace("Infinity", "2"))).toBe("fail");
  expect(price(tier.replace("Infinity", "dynamic"))).toBe("skip");
  expect(price("settings")).toBe("skip");
  expect(scan("billing", "createPlan", plan, true, "0.23.0").status).toBe(
    "warn",
  );
});
test("invoice history requires a ledger, meter and roster", () => {
  const review = (options: string) =>
    scan("billing/invoices", "createInvoiceLedger", options, true, "0.24.0")
      .status;
  const good =
    "{ledger:{transaction(){}},meter:{reconcile(){}},roster:async()=>{}}";
  expect(review(good)).toBe("ok");
  expect(review("{}")).toBe("fail");
  expect(review(good.replace("roster", "other"))).toBe("fail");
  expect(review(good.replace("transaction", "read"))).toBe("fail");
  expect(review("config")).toBe("skip");
});
test("invoice delivery checks endpoint, exact precision, review and approval wiring", () => {
  const validate = (api: string, value: string, v = "0.25.0") =>
    scan("billing/invoices", api, value, true, v).status;
  const opts =
    '{kind:"collect",id:"x",account:"PRIVATE_MARKER",mode:"review",endpoint:"https://example.org",token:()=>secret,minorDigits:{usd:2}}';
  expect(validate("createHttpsInvoiceDestination", opts)).toBe("ok");
  for (const bad of [
    opts.replace("https", "http"),
    opts.replace("usd:2", "usd:12"),
    opts.replace("review", "retry"),
    opts.replace("()=>secret", '"PRIVATE_MARKER"'),
    opts.replace(".org", ".org?PRIVATE_MARKER"),
  ])
    expect(validate("createHttpsInvoiceDestination", bad)).toBe("fail");
  const dest =
    '{id:"x",kind:"collect",minorDigits:{usd:2},binding:"live",account:"a",mode:"review",submit(){},lookup(){}}';
  const ledger =
    "{ledger:{transaction(){}},meter:{reconcile(){}},roster(){},delivery:{approval(){},destinations:[" +
    dest +
    "]}}";
  expect(validate("createInvoiceLedger", ledger)).toBe("ok");
  for (const bad of [
    ledger.replace("usd:2", "usd:-1"),
    ledger.replace("approval", "unknown"),
    ledger.replace("lookup", "other"),
    ledger.replace(dest, dest + "," + dest),
  ])
    expect(validate("createInvoiceLedger", bad)).toBe("fail");
  expect(validate("createInvoiceLedger", ledger, "0.24.0")).toBe("fail");
});

test("credit storage and provider policies require migrated Billing", () => {
  const client = "{query(){},transaction(){}}";
  for (const [entry, api] of [
    ["provider-budget", "createProviderBudget"],
    ["prepaid-postgres", "createCreditReconciliation"],
    ["credit-work", "createPostgresCreditWork"],
  ] as const) {
    expect(scan("billing/" + entry, api, client, true, "0.25.0").status).toBe(
      "fail",
    );
    expect(scan("billing/" + entry, api, client, true, "0.26.0").status).toBe(
      "ok",
    );
    expect(scan("billing/" + entry, api, "{}", true, "0.26.0").status).toBe(
      "fail",
    );
  }
});

test("spend admission rejects incomplete authority, invalid caps and production test policies", () => {
  const from = "billing/spend";
  const args =
    '{client:{query(){},transaction(){}},runId:"PRIVATE_MARKER",authorizationId:"grant",scope:"a",period:"p",maxRequests:1,maxMicros:20,approve(){},lookup(){}}, async()=>{}';
  expect(scan(from, "withSpendRun", args, true, "0.27.0").status).toBe("warn");
  for (const bad of [
    args.replace("lookup(){}", ""),
    args.replace("transaction(){}", ""),
    args.replace(":20", ":0"),
    args.replace("async()=>{}", "false"),
  ])
    expect(scan(from, "withSpendRun", bad).status).toBe("fail");
  expect(scan(from, "withSpendRun", args, true, "0.26.0").status).toBe("fail");
  const free = '{kind:"synthetic",allow(){},maxMicros:0}';
  expect(scan(from, "installSyntheticSpendForTests", free).status).toBe("fail");
  expect(scan(from, "withZeroCostSpend", free + ",()=>{}").status).toBe("fail");
  expect(
    scan(from, "withZeroCostSpend", free + ",()=>{}", false).status,
  ).not.toBe("fail");
  expect(scan(from, "paidTool", '"lookup", false').status).toBe("fail");
  expect(
    scan(from, "reviewSpendRun", '{query(){},transaction(){}},"id",{},[]')
      .status,
  ).toBe("fail");
});
test("gateway checks account binding, hard limits, retention and price validity without logging secrets", () => {
  const config = `{project:"proj",organization:"org",apiKey:process.env.KEY,storage:"accept-openai-retention",zeroDataRetention:false,budgetRounding:"ceil-per-attempt",client:{transaction(){},query(){}},price:{version:"1",project:"proj",organization:"org",termsId:"terms",approvedBy:"ops",model:"gpt-5.4-mini-2026-03-17",tier:"default",billing:"flat-text-only",currency:"USD",validFrom:0,expiresAt:4102444800000,cachedMicrosPerMillion:1,inputMicrosPerMillion:2,outputMicrosPerMillion:3}}`;
  const review = (s: string) => scan("ai-gateway", "createAIGateway", s).status;
  expect(review(config)).toBe("warn");
  for (const [k, v] of [
    ['proj"', 'another"'],
    ["false", "true"],
    ["4102444800000", "1"],
    ["process.env.KEY", '"PRIVATE_MARKER"'],
    ["Million:1", "Million:4"],
    ["default", "auto"],
    ["ceil-per-attempt", "round"],
    ["flat-text-only", "variable"],
  ] as const)
    expect(review(config.replace(k, v))).toBe("fail");
});
test("embedding gateway requires opt-in, supported dimensions and account pricing", () => {
  const config =
    '{project:"proj",organization:"org",apiKey:process.env.KEY,receipt:"accept-direct-https",dimensions:1536,budgetRounding:"ceil-per-attempt",client:{transaction(){},query(){}},price:{version:"1",project:"proj",organization:"org",termsId:"terms",approvedBy:"ops",model:"text-embedding-3-small",billing:"flat-embedding-input",currency:"USD",validFrom:0,expiresAt:4102444800000,inputMicrosPerMillion:20000}}';
  const check = (s: string, v = "0.2.0") =>
    scan("ai-gateway", "createEmbeddingGateway", s, true, v).status;
  expect(check(config)).toBe("warn");
  expect(check(config.replace("small", "large").replace("1536", "3072"))).toBe(
    "warn",
  );
  expect(check(config, "0.1.1")).toBe("fail");
  for (const [a, b] of [
    ["1536", "1537"],
    ["small", "other"],
    ["accept-direct-https", "auto"],
    ["process.env.KEY", '"PRIVATE_MARKER"'],
    ["20000", "0"],
  ] as const)
    expect(check(config.replace(a, b))).toBe("fail");
});
test("Voyage needs a bounded approved direct receipt and correct gateway version", () => {
  const config =
    '{project:"proj",organization:"org",apiKey:process.env.KEY,receipt:"accept-direct-https",maxCandidates:1000,budgetRounding:"ceil-per-attempt",client:{transaction(){},query(){}},price:{version:"1",project:"proj",organization:"org",termsId:"terms",approvedBy:"ops",model:"rerank-2",billing:"flat-voyage-rerank",currency:"USD",validFrom:0,expiresAt:4102444800000,inputMicrosPerMillion:50000}}';
  const check = (s: string, v = "0.3.0") =>
    scan("ai-gateway", "createRerankGateway", s, true, v).status;
  expect(check(config)).toBe("warn");
  expect(check(config, "0.2.0")).toBe("fail");
  for (const [a, b] of [
    ["1000", "1001"],
    ["1000", "0"],
    ["rerank-2", "rerank-3"],
    ["accept-direct-https", "auto"],
    ["50000", "0"],
    ["process.env.KEY", '"PRIVATE_MARKER"'],
  ] as const)
    expect(check(config.replace(a, b))).toBe("fail");
});

test("managed OCR requires explicit limits, separate terms and a protected store", () => {
  const config = `{tenant:"t",mode:"page",maxPages:20,maxFileBytes:10000,maxOutputBytes:50000,outputs:{load(){},save(){}},project:"proj",organization:"org",apiKey:process.env.KEY,storage:"accept-openai-retention",zeroDataRetention:false,budgetRounding:"ceil-per-attempt",client:{transaction(){},query(){}},price:{version:"1",project:"proj",organization:"org",termsId:"terms",approvedBy:"ops",model:"gpt-5.4-mini-2026-03-17",tier:"default",billing:"flat-multimodal",currency:"USD",validFrom:0,expiresAt:4102444800000,cachedMicrosPerMillion:1,inputMicrosPerMillion:2,outputMicrosPerMillion:3}}`;
  const review = (s: string) =>
    scan("ai-gateway", "createOCRGateway", s, true, "0.4.0").status;
  expect(review(config)).toBe("warn");
  for (const k of ["maxPages:20", "flat-multimodal", "load", "page"])
    expect(review(config.replace(k, "invalid"))).toBe("fail");
  expect(scan("documents", "createPagedPDFExtractor", "{}").status).toBe(
    "fail",
  );
  expect(
    scan("rag", "geminiOCR", '{defaultModel:"gemini-2.5-flash"}').status,
  ).toBe("fail");
  expect(
    scan(
      "rag",
      "createManagedRAGPDFExtractor",
      "{gateway:{extract(){}},authorize(){}}",
      false,
      "0.35.0",
    ).status,
  ).toBe("ok");
});
test("transcription uses exact duration terms, credentials only in Gateway and per-turn admission", () => {
  const config =
    '{tenant:"t",mode:"turn",client:{transaction(){},query(){}},apiKey:"fixture",project:"p",organization:"o",budgetRounding:"ceil-per-attempt",maxSeconds:60,maxFileBytes:1024,maxOutputBytes:1024,outputs:{load(){},save(){}},receipt:"accept-direct-https",price:{version:"v",termsId:"s",approvedBy:"ops",project:"p",organization:"o",model:"gpt-transcribe",billing:"ceil-seconds-per-file",microsPerMinute:123,currency:"USD",validFrom:1,expiresAt:4102444800000}}';
  const review = (s: string) =>
    scan("ai-gateway", "createTranscriptionGateway", s, false, "0.5.0").status;
  expect(review(config)).toBe("ok");
  for (const key of [
    "maxSeconds:60",
    "save",
    "gpt-transcribe",
    "microsPerMinute",
    "accept-direct-https",
  ])
    expect(review(config.replace(key, "bad"))).toBe("fail");
  expect(
    scan("voice-openai-whisper", "openaiWhisper", '{apiKey:"secret"}').status,
  ).toBe("fail");
  expect(
    scan(
      "voice-openai-whisper",
      "openaiWhisper",
      '{gateway:{mode:"turn",transcribe(){}},authorize(){}}',
      false,
      "0.2.0",
    ).status,
  ).toBe("ok");
  expect(
    scan("voice-openai", "openai", '{inputTranscriptionModel:"whisper-1"}')
      .status,
  ).toBe("fail");
  expect(scan("rag", "createRAGMediaFileExtractor", "{}").status).toBe("fail");
});
test("managed media requires a durable ledger, protected store and complete host adapter", () => {
  const config =
    '{tenant:"t",account:"a",route:"fixed",kind:"video",client:{transaction(){},query(){}},adapter:{authorize(){},lookup(){},cancel(){},download(){},submit(){}},storage:{load(){},save(){}}}';
  const scanMedia = (s: string, v = "0.6.0") =>
    scan("ai-gateway", "createMediaGateway", s, false, v).status;
  expect(scanMedia(config)).toBe("ok");
  for (const method of [
    "video",
    "transaction",
    "authorize",
    "lookup",
    "cancel",
    "download",
    "submit",
    "load",
    "save",
  ])
    expect(scanMedia(config.replace(method, "bad"))).toBe("fail");
  expect(scanMedia(config, "0.5.0")).toBe("fail");
});

test("fixed media requires binding account terms, supported model, streaming storage and active prices", () => {
  const config =
    '{tenant:"t",apiToken:"fixture",encryptionKey:key,client:{transaction(){},query(){}},blob:{put(){},getStream(){}},terms:{model:"black-forest-labs/flux-1.1-pro",billing:"binding-single-output-all-inclusive",account:"t",accountType:"organization",currency:"USD",contractId:"approved",approvedBy:"ops",fixedMicros:1,validFrom:1,expiresAt:4102444800000}}';
  const review = (s: string, v = "0.7.0") =>
    scan("ai-gateway", "createReplicateMediaGateway", s, false, v).status;
  expect(review(config)).not.toBe("fail");
  for (const k of [
    "getStream",
    "put",
    "accountType",
    "fixedMicros",
    "approvedBy",
    "binding-single-output-all-inclusive",
    "flux-1.1-pro",
    "USD",
    "4102444800000",
  ])
    expect(review(config.replace(k, "0"))).toBe("fail");
  expect(review(config, "0.6.1")).toBe("fail");
});

test("AI tools require classification, authorization and durable ledgers", () => {
  const tool = (body: string) =>
    scan(
      "ai",
      "generateAIWithTools",
      "{tools:{submit:{handler(){}, " + body + "}}}",
      true,
      "0.15.0",
    ).status;
  expect(tool("")).toBe("fail");
  expect(tool("execution:'read-only'")).toBe("ok");
  expect(tool("execution:'side-effect'")).toBe("fail");
  expect(
    tool(
      "execution:'side-effect',authorize(){},ledger:{durable:false,execute(){}}",
    ),
  ).toBe("fail");
  expect(
    tool(
      "execution:'side-effect',authorize(){},ledger:{durable:true,execute(){}}",
    ),
  ).toBe("warn");
  expect(
    scan(
      "ai/tools",
      "codeModeTool",
      "{tools:{submit:{execution:'side-effect', handler(){}}}}",
    ).status,
  ).toBe("fail");
  expect(
    scan(
      "ai",
      "createPostgresToolLedger",
      "{tenant:'t',account:'a',runner:{transaction(){}},results:{load(){}}}",
    ).status,
  ).toBe("fail");
});

test("AI chat accepts dynamic definitions for runtime review and rejects unclassified literals", () => {
  expect(scan("ai", "aiChat", "{tools:()=>registry}").status).toBe("skip");
  expect(scan("ai", "aiChat", "{tools:{sample:{handler(){}}}}").status).toBe(
    "fail",
  );
  expect(
    scan(
      "ai/tools",
      "hardenUntrustedTool",
      "{execution:'read-only',handler(){}}",
    ).status,
  ).toBe("ok");
});
