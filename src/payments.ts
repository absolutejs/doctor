import { inspectInvoice } from "./invoice.js";
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const wallet = [
  "createWallet",
  "createAgentWallet",
  "inspectWalletFunding",
  "inspectWalletFundingPolicy",
  "createHmacSpendMandateSigner",
];
const checkoutTools = [
  "createCheckoutHandoffTool",
  "createPurchaseStatusTool",
  "createBillingReportTools",
  "createBillingManagementTool",
];
const sources: [string, string[]][] = [
  [
    "ai",
    [
      "generateAIWithTools",
      "aiChat",
      "streamAIWithTools",
      "streamAIToSSE",
      "streamAI",
      "createPostgresToolLedger",
    ],
  ],
  ["ai/tools", ["codeModeTool", "hardenUntrustedTool", "hardenUntrustedTools"]],
  ["voice-openai", ["openai"]],
  ["voice-openai-whisper", ["openaiWhisper"]],
  [
    "documents",
    [
      "createImageOCRExtractor",
      "createMediaFileExtractor",
      "createPDFOCRExtractor",
      "createPagedPDFExtractor",
    ],
  ],
  [
    "rag",
    [
      "createRAGImageOCRExtractor",
      "createManagedRAGMediaExtractor",
      "createRAGMediaFileExtractor",
      "openaiTranscriber",
      "openaiCompatibleTranscriber",
      "ollamaTranscriber",
      "createRAGPDFOCRExtractor",
      "createRAGPagedPDFExtractor",
      "createManagedRAGPDFExtractor",
      "anthropicOCR",
      "geminiOCR",
      "openaiOCR",
      "openaiCompatibleOCR",
      "ollamaOCR",
    ],
  ],
  [
    "ai-gateway",
    [
      "createAIGateway",
      "createEmbeddingGateway",
      "createRerankGateway",
      "createMediaGateway",
      "createReplicateMediaGateway",
      "createTranscriptionGateway",
      "createOCRGateway",
    ],
  ],
  ["billing", ["createPlan", "computeInvoice"]],
  [
    "billing/invoices",
    ["createInvoiceLedger", "createHttpsInvoiceDestination"],
  ],
  ["wallet", wallet],
  ["agent/wallet", wallet],
  [
    "wallet-stripe",
    [
      "createStripeWalletAdapter",
      "createStripeWalletReconciler",
      "createPostgresStripeWalletReceipts",
      "probeStripeWalletWebhook",
      "toWalletFundingEvent",
    ],
  ],
  ["billing/prepaid", ["createCreditAccountLedger", "inspectCreditReceipt"]],
  [
    "billing/prepaid-postgres",
    ["createPostgresCreditAccountStore", "createCreditReconciliation"],
  ],
  ["billing/credit-work", ["createPostgresCreditWork"]],
  [
    "billing/checkout-handoff",
    [
      "createPostgresCheckoutHandoffs",
      "checkoutHandoffUrl",
      "checkoutSameOrigin",
    ],
  ],
  ["billing/ledger", ["createUsageLedger"]],
  [
    "billing/spend",
    [
      "withSpendRun",
      "withZeroCostSpend",
      "installSyntheticSpendForTests",
      "paidTool",
      "reviewSpendRun",
    ],
  ],
  ["billing/provider-budget", ["createProviderBudget"]],
  ["billing/paid-work-policy", ["createPaidWorkPolicy"]],
  [
    "commerce",
    ["createStorefrontCheckout", "discountAmountCents", "isDiscountValid"],
  ],
  [
    "commerce/drizzle",
    [
      "createStorefrontAftercareEvidenceService",
      "createStorefrontAftercareService",
      "bindMembership",
      "getMembership",
      "auditMemberships",
      "reconcileMembership",
      "syncMembershipCredit",
      "reconcileMembershipEvent",
      "upsertMembership",
      "listMemberships",
      "setMembershipStatus",
      "ensureLoyalty",
      "assignLoyalty",
      "getLoyalty",
      "listLoyalty",
      "redeemLoyalty",
      "auditLoyalty",
      "reviewLoyalty",
      "resolveLoyaltyReview",
      "addLoyaltyPoints",
      "spendLoyaltyPoints",
      "setReferredBy",
      "getLoyaltyByReferralCode",
      "issueGiftCard",
      "assignGiftCard",
      "getGiftCard",
      "redeemGiftCard",
      "auditGiftCards",
      "createStorefrontOrderService",
      "createStorefrontPaymentService",
      "createStorefrontPaymentReconciliation",
      "createStorefrontFulfillmentService",
    ],
  ],
  [
    "commerce-dubow",
    [
      "createDubowClient",
      "createDubowFulfillment",
      "serializeDubowOrder",
      "validateDubowOrder",
    ],
  ],
  ["commerce-customcat", ["createCustomCatFulfillment"]],
  ["commerce-easypost", ["createEasyPostProvider"]],
  [
    "commerce-operations-procurement",
    ["createHttpProcurementAdapter", "buildCxmlOrderRequest"],
  ],
  ["commerce-nmi", ["createNmiPayment", "verifyNmiSignature"]],
  [
    "commerce-stripe",
    [
      "createStripePayment",
      "createStripeWebhookEndpointManager",
      "verifyStripeWebhookSigningSecret",
    ],
  ],
  [
    "commerce-square",
    ["createSquareTerminal", "createSquareOAuth", "refreshingAccessToken"],
  ],
  ["mcp", checkoutTools],
  ["agent/mcp", checkoutTools],
];
const rules = new Map<string, string[]>(
  sources.map(([name, apis]) => ["@absolutejs/" + name, apis]),
);
const methods = new Map<string, Record<string, number>>([
  ["createAIGateway", { run: 0 }],
  ["createEmbeddingGateway", { run: 0 }],
  ["createRerankGateway", { run: 0 }],
  ["createOCRGateway", { extract: 0 }],
  ["createMediaGateway", { enqueue: 0 }],
  ["createReplicateMediaGateway", { approve: 0, enqueue: 0, runWorker: 0 }],
  ["createTranscriptionGateway", { transcribe: 0 }],
  [
    "createInvoiceLedger",
    {
      finalize: 0,
      reconcile: 0,
      backfillReport: 0,
      authorizeCollection: 0,
      deliverInvoice: 0,
      refreshSettlement: 0,
      reviewDelivery: 0,
      deliveryWork: 0,
      invoiceDeliveries: 0,
    },
  ],
  [
    "createStorefrontAftercareService",
    {
      openCustomerCase: 0,
      assignReturn: 0,
      inspectReturn: 0,
      cancelReturn: 0,
      approveExchange: 0,
      cancelExchange: 0,
      completeExchange: 0,
      auditDisputes: 0,
      reviewDispute: 0,
      auditReturns: 0,
    },
  ],
  ["createStorefrontAftercareEvidenceService", { queueEvidence: 0 }],
  ["createStorefrontOrderService", { requestRefund: 0 }],
  [
    "createStorefrontFulfillmentService",
    { runCycle: 0, retry: 0, quarantine: 0, audit: 0, inspect: 0, recover: 0 },
  ],
  ["createDubowClient", { readOrder: 1, submitOrders: 0 }],
  [
    "createDubowFulfillment",
    { getOrder: 0, getOrderByExternalId: 0, submitOrder: 0 },
  ],
  [
    "createCustomCatFulfillment",
    { getOrder: 0, getOrderByExternalId: 0, submitOrder: 0 },
  ],
  [
    "createEasyPostProvider",
    { buyLabel: 0, inspectLabel: 0, buyCheapestLabel: 0 },
  ],
  ["createHttpProcurementAdapter", { transmit: 0, inspect: 0 }],
  ["createWallet", { fund: 0, applyFundingEvent: 0 }],
  [
    "createStorefrontPaymentReconciliation",
    { inspect: 0, audit: 0, recover: 0 },
  ],
  [
    "createNmiPayment",
    {
      readSettlement: 0,
      queryTransaction: 0,
      queryTransactionByOrderId: 0,
      chargeNewCard: 0,
      chargeSavedCard: 0,
      chargeSavedCardCustomerInitiated: 0,
      validateNewCard: 0,
      voidTransaction: 0,
      refundTransaction: 0,
    },
  ],
  ["createAgentWallet", { quoteSpend: 0, requestSpend: 0 }],
  [
    "createStripeWalletAdapter",
    {
      createFundingCheckout: 0,
      verifyAndNormalizeWebhook: 0,
      verifyWebhook: 0,
    },
  ],
  ["createStripeWalletReconciler", { reconcile: 0 }],
  ["createCreditReconciliation", { reviewOpening: 0, reconcile: 0 }],
  [
    "createPostgresCreditWork",
    { begin: 0, record: 0, handoff: 0, resolveDeferred: 0, finishDeferred: 0 },
  ],
  [
    "createProviderBudget",
    {
      configure: 0,
      reserve: 0,
      settle: 0,
      inspect: 0,
      resolve: 0,
      acknowledgeOverrun: 0,
    },
  ],
  ["createCreditAccountLedger", { execute: 2, receipt: 0 }],
  [
    "createPostgresCheckoutHandoffs",
    { issue: 1, exchange: 0, authorize: 0, selectQuote: 3, lockPayment: 0 },
  ],
  [
    "createStorefrontPaymentService",
    {
      checkout: 0,
      processWebhook: 0,
      runWebhookConnectionReconciliationCycle: 0,
    },
  ],
  [
    "createStripePayment",
    {
      readSubscription: 0,
      readDispute: 0,
      readSettlement: 0,
      createCheckout: 0,
      refundBySession: 0,
      verifyWebhook: 0,
      verifyEvent: 0,
    },
  ],
  ["createStripeWebhookEndpointManager", { create: 0, update: 1 }],
  ["createSquareTerminal", { startCheckout: 0, verifyWebhook: 0 }],
]);
const positional = new Map([
  ["streamAI", 3],
  ["streamAIToSSE", 2],
  ["bindMembership", 1],
  ["getMembership", 1],
  ["auditMemberships", 1],
  ["reconcileMembership", 1],
  ["syncMembershipCredit", 1],
  ["reconcileMembershipEvent", 1],
  ["upsertMembership", 1],
  ["listMemberships", 1],
  ["setMembershipStatus", 1],
  ["ensureLoyalty", 1],
  ["assignLoyalty", 1],
  ["getLoyalty", 1],
  ["listLoyalty", 1],
  ["redeemLoyalty", 1],
  ["auditLoyalty", 1],
  ["reviewLoyalty", 1],
  ["resolveLoyaltyReview", 1],
  ["addLoyaltyPoints", 1],
  ["spendLoyaltyPoints", 1],
  ["setReferredBy", 1],
  ["getLoyaltyByReferralCode", 1],
  ["issueGiftCard", 1],
  ["assignGiftCard", 1],
  ["getGiftCard", 1],
  ["redeemGiftCard", 1],
  ["auditGiftCards", 1],
  ["inspectWalletFunding", 1],
  ["inspectCreditReceipt", 3],
  ["toWalletFundingEvent", 1],
]);
export const paymentArguments = new Map<string, number>();
for (const [from, apis] of rules)
  for (const name of apis) {
    const index = positional.get(name);
    if (index) paymentArguments.set(JSON.stringify([from, name]), index);
    for (const [method, at] of Object.entries(methods.get(name) ?? {}))
      if (at) paymentArguments.set(JSON.stringify([from, name, method]), at);
  }
export const paymentApis = (pkg: string) =>
  [...rules].filter(([from]) => from === pkg || from.startsWith(pkg + "/"));
export const paymentMethods = (pkg: string) =>
  paymentApis(pkg).flatMap(([, names]) =>
    names.flatMap((name) => Object.keys(methods.get(name) ?? {})),
  );

export function inspectPayments(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (!rules.get(call.from)?.includes(call.name)) return;
  if (
    call.from === "@absolutejs/billing" ||
    call.from === "@absolutejs/billing/invoices"
  ) {
    if (
      call.method &&
      !Object.hasOwn(methods.get(call.name) ?? {}, call.method)
    )
      return;
    return inspectInvoice(call, loc, pkg, production, version);
  }
  if (call.method && !Object.hasOwn(methods.get(call.name) ?? {}, call.method))
    return;
  const {
    api,
    prod,
    errors,
    warnings,
    pending,
    get,
    required,
    object,
    text,
    callback,
    limit,
    finish,
  } = factoryReview(call, loc, pkg, production, "payments");
  if (call.from === "@absolutejs/ai" || call.from === "@absolutejs/ai/tools") {
    if (version && Bun.semver.satisfies(version, "<0.15.0")) {
      warnings.add(
        "Upgrade AI to 0.15 and classify tools before enabling side effects",
      );
      return finish();
    }
    if (api === "createPostgresToolLedger") {
      text("tenant");
      text("account");
      storeMethods("runner", ["transaction"]);
      storeMethods("results", ["load", "save"]);
      if (get("leaseMs") !== absent) {
        number("leaseMs", 1000);
        const lease = get("leaseMs");
        if (typeof lease === "number" && lease > 3600000)
          errors.add("Tool lease exceeds one hour");
      }
      if (prod)
        warnings.add(
          "Verify the tool schema, protected durable result storage and audited recovery",
        );
      return finish();
    }
    const single = api === "hardenUntrustedTool";
    const key = single || api === "hardenUntrustedTools" ? "$self" : "tools";
    if (
      get(key) === absent &&
      (api === "aiChat" || api === "streamAI" || api === "streamAIToSSE")
    )
      return;
    if (api === "aiChat" && call.callback?.(key) === true) {
      pending.add("dynamic tool definitions");
      return finish();
    }
    if (!object(key)) return finish();
    const tools = single
      ? [{ literal: get, callback: call.callback, object: call.objectLiteral }]
      : call.members?.(key, "registry");
    if (!tools) pending.add("tool definitions");
    for (const t of tools ?? []) {
      const mode = t.literal("execution");
      if (mode === unknown) {
        pending.add("tool execution");
        continue;
      }
      if (
        mode !== "read-only" &&
        (mode !== "side-effect" || call.from.endsWith("/tools"))
      ) {
        errors.add("Classify tools explicitly and use only read-only bridges");
        continue;
      }
      for (const field of mode === "side-effect"
        ? ["handler", "authorize"]
        : ["handler"]) {
        const fn = t.callback?.(field);
        if (fn === unknown || fn === undefined) pending.add("tool " + field);
        else if (fn !== true) errors.add("Provide tool " + field);
      }
      if (mode === "side-effect") {
        if (t.object?.("ledger")) {
          const flag = t.literal("ledger.durable");
          const execute = t.callback?.("ledger.execute");
          if (flag === unknown || execute === unknown)
            pending.add("ledger implementation");
          if (
            (flag !== unknown && flag !== true) ||
            (execute !== true && execute !== unknown)
          )
            errors.add("Require durable ledger execution");
        } else if (t.literal("ledger") === unknown)
          pending.add("ledger implementation");
        else errors.add("Supply a durable tool ledger");
        if (prod)
          warnings.add(
            "Verify exact host authorization, stable business keys and reviewed recovery",
          );
      }
    }
    return finish();
  }
  const has = (key: string) => get(key) !== absent;
  const arg = (index: number, key?: string) =>
    call.argumentLiteral ? call.argumentLiteral(index, key) : unknown;
  const receiver = (key: string) =>
    call.receiverLiteral ? call.receiverLiteral(key) : unknown;
  function stringValue(
    value: ReturnType<typeof get>,
    label: string,
    max = Infinity,
  ) {
    if (value === unknown) pending.add(label);
    else if (typeof value !== "string" || !value.trim() || value.length > max)
      errors.add(
        "Provide a nonblank " +
          label +
          (max === Infinity ? "" : " of at most " + max + " characters"),
      );
  }
  function number(key: string, min = 1) {
    if (required(key)) limit(key, min);
  }
  function secret(key: string, label = key) {
    const value = get(key);
    if (value === unknown) {
      text(key);
      return;
    }
    if (typeof value !== "string" || !value || /\s/.test(value))
      errors.add("Provide " + label + " without whitespace");
    else if (prod) warnings.add("Load " + label + " outside source");
  }
  function testKey(key: string) {
    const value = get(key);
    if (prod && typeof value === "string" && /^(sk|rk)_test_/.test(value))
      errors.add("Use a live Stripe server key in production");
    if (typeof value === "string" && /^(pk_|whsec_)/.test(value))
      errors.add("Use a Stripe server key for " + key);
  }
  function flag(key: string) {
    const value = get(key);
    if (value === unknown) pending.add(key);
    else if (value !== absent && typeof value !== "boolean")
      errors.add("Use a boolean for " + key);
    return value;
  }
  function gate(key: string, optional = false) {
    callback(key, optional);
    if (prod && call.returnLiteral?.(key) === true)
      errors.add("Replace unconditional approval in " + key);
  }
  function endpoint(key: string, label = key, fixed = false, value = get(key)) {
    if (value === unknown) {
      pending.add(label);
      return;
    }
    try {
      if (typeof value !== "string" || value.trim() !== value) throw Error();
      const u = new URL(value);
      if (
        u.username ||
        u.password ||
        u.hash ||
        (fixed && u.search) ||
        u.protocol !== "https:"
      ) {
        if (
          !prod &&
          !fixed &&
          !u.username &&
          !u.password &&
          !u.hash &&
          u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
          key !== "endpointUrl"
        )
          return;
        throw Error();
      }
    } catch {
      errors.add(
        "Use an HTTPS URL without credentials or fragments for " +
          label +
          (fixed ? " and omit the query" : ""),
      );
    }
  }
  function stable(
    value: ReturnType<typeof get>,
    label: string,
    optional = false,
  ) {
    if (value === absent && optional) {
      if (prod) warnings.add("Supply a stable " + label + " for retries");
      return;
    }
    stringValue(value, label);
    if (prod && typeof value === "string" && value.trim())
      warnings.add(
        "Scope " +
          label +
          " to one logical operation and reuse it only for retries",
      );
  }
  function distinct(a: string, b: string) {
    const v = get(a);
    if ((typeof v === "string" && v === get(b)) || call.sameBinding?.(a, b))
      errors.add("Use distinct " + a + " and " + b);
  }
  function accounts(prefix = "") {
    text(prefix + "accountId");
    text(prefix + "clearingAccountId");
    distinct(prefix + "accountId", prefix + "clearingAccountId");
  }
  function funding() {
    accounts();
    number("amountCents");
    stable(get("idempotencyKey"), "idempotencyKey");
    text("paymentRef");
    if (call.method !== "fund") {
      const kind = get("kind");
      if (kind === unknown) pending.add("kind");
      else if (
        typeof kind !== "string" ||
        !["funding", "refund", "dispute", "dispute-reversal"].includes(kind)
      )
        errors.add("Choose a supported funding event kind");
    }
  }
  function currencies(key: string) {
    const value = get(key);
    text(key);
    if (typeof value === "string" && !/^[A-Z]{3}$/.test(value))
      errors.add("Use a three-letter uppercase currency for " + key);
  }
  function credit(offset: number) {
    stringValue(arg(offset), "accountId", 256);
    stringValue(arg(offset + 1), "operationId", 256);
    if (api.endsWith(".receipt")) return;
    if (prod && typeof arg(offset + 1) === "string" && api.endsWith(".execute"))
      warnings.add("Scope operationId to one credit command");
    const kind = get("kind");
    if (kind === unknown) {
      pending.add("credit command");
      return;
    }
    switch (kind) {
      case "grant":
      case "reverse": {
        const bucket = get("bucket");
        if (bucket === unknown) pending.add("bucket");
        else if (bucket !== "purchased" && bucket !== "promotional")
          errors.add("Choose purchased or promotional for bucket");
        break;
      }
      case "subscription":
        text("membershipId");
        text("periodId");
        text("periodEnd");
        number("revision");
        number("allowance", 0);
        if (required("revoked")) flag("revoked");
        if (has("increasedFrom")) number("increasedFrom", 0);
        return;
      case "period":
        text("periodId");
        if (get("periodEnd") !== null) text("periodEnd");
        number("allowance", 0);
        return;
      case "reserve_promotional":
        text("actorId");
        text("reservationId");
        break;
      case "reserve":
      case "settle":
        text("reservationId");
        break;
      case "release":
        text("reservationId");
        return;
      case "debit":
        flag("allowDebt");
        if (has("reference")) stringValue(get("reference"), "reference", 256);
        break;
      default:
        errors.add("Supply a supported credit command kind");
        return;
    }
    number(
      "credits",
      kind === "reserve" || kind === "reserve_promotional" ? 1 : 0,
    );
  }
  function token(index: number, name: string) {
    const value = arg(index);
    if (value === unknown) pending.add(name);
    else if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value))
      errors.add("Supply a valid checkout " + name);
    else if (prod) warnings.add("Keep checkout " + name + " outside source");
  }
  function session() {
    token(0, "session");
    token(1, "CSRF token");
    if (typeof arg(0) === "string" && arg(0) === arg(1))
      errors.add("Use distinct session and CSRF tokens");
  }
  function quote() {
    stringValue(get("productId"), "productId", 128);
    number("credits");
    number("amountCents");
    currencies("currency");
  }
  function lines(key: string) {
    const rows = call.members?.(key, "list");
    if (!rows) {
      if (get(key) === unknown && !call.objectLiteral?.(key)) pending.add(key);
      else errors.add("Provide a list for " + key);
      return;
    }
    if (!rows.length) errors.add("Include at least one line in " + key);
    for (const row of rows) {
      for (const field of key === "lineItems"
        ? ["quantity", "amountCents"]
        : ["quantity"]) {
        const v = row.literal(field);
        if (v === unknown) pending.add("line " + field);
        else if (
          typeof v !== "number" ||
          !Number.isSafeInteger(v) ||
          v < (field === "quantity" ? 1 : 0)
        )
          errors.add("Check " + key + " line " + field);
      }
    }
  }
  function supplied(key: string) {
    const value = get(key);
    return (
      value !== absent &&
      (value !== unknown ||
        call
          .members?.("$self", "registry")
          ?.some((field) => field.name === key) ||
        call.isArray?.(key) ||
        call.objectLiteral?.(key))
    );
  }
  function giftVersion() {
    if (version && Bun.semver.satisfies(version, "<0.40.1-beta.72"))
      errors.add(
        "Upgrade Commerce to beta.72 and migrate card ownership, balances and refund actions",
      );
  }
  function giftCents(key: string, min = 1) {
    number(key, min);
    const cents = get(key);
    if (typeof cents === "number" && cents > 2147483647)
      errors.add("Use a supported amount for " + key);
  }
  function giftCode(key: string) {
    secret(key);
    const code = get(key);
    if (typeof code === "string" && code.trim().toUpperCase().length > 40)
      errors.add("Use a gift card code of at most 40 characters");
  }
  function discountCheckout() {
    if (
      supplied("couponId") ||
      supplied("discountCodes") ||
      call.isArray?.("discountCode")
    )
      errors.add(
        "Use one discountCode without provider coupons or stacked codes",
      );
    if (!supplied("discountCode")) return;
    const code = get("discountCode");
    stringValue(code, "discountCode", 60);
    if (
      typeof code === "string" &&
      (code !== code.trim() || code.includes("\0"))
    )
      errors.add(
        "Use an exact discountCode without padding or null characters",
      );
    if (api === "createStorefrontCheckout")
      errors.add(
        "Use createStorefrontPaymentService.checkout to reserve discounts",
      );
    if (version && Bun.semver.satisfies(version, "<0.40.1-beta.71"))
      errors.add(
        "Upgrade Commerce and migrate discount redemptions before using discountCode",
      );
    const owner = get("ownerKey"),
      catalog = get("storefront.catalog.ownerKey");
    if (
      api !== "createStorefrontCheckout" &&
      catalog !== unknown &&
      (typeof catalog !== "string" ||
        !catalog.trim() ||
        (typeof owner === "string" && catalog !== owner))
    )
      errors.add("Match the discount catalog owner to ownerKey");
  }
  function countedStock(key: string) {
    const listings = call.members?.("storefront.listings", "list");
    const requested = call.members?.(key, "list");
    if (!listings || !requested) return;
    const demand = new Map<string, number>();
    for (const row of requested) {
      const id = row.literal("variantId"),
        listing = row.literal("listingId"),
        quantity = row.literal("quantity");
      if (
        typeof id !== "string" ||
        typeof listing !== "string" ||
        typeof quantity !== "number" ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0
      )
        continue;
      const variant = listings
        .find((entry) => entry.literal("listing.id") === listing)
        ?.items?.("variants")
        ?.find((entry) => entry.literal("id") === id);
      if (variant?.literal("inventoryPolicy") !== "deny") continue;
      if (api === "createStorefrontCheckout")
        errors.add(
          "Use createStorefrontPaymentService.checkout for deny inventory reservations",
        );
      if (version && Bun.semver.satisfies(version, "<0.40.1-beta.70"))
        errors.add(
          "Migrate the reservation table and upgrade Commerce to 0.40.1-beta.70 or newer",
        );
      const units = (demand.get(id) ?? 0) + quantity;
      demand.set(id, units);
      const stock = variant.literal("inventoryQuantity");
      if (stock === unknown) pending.add("inventoryQuantity");
      else if (
        typeof stock !== "number" ||
        !Number.isSafeInteger(stock) ||
        stock < units
      )
        errors.add("Combined cart quantity exceeds available deny inventory");
      if (api !== "createStorefrontCheckout") {
        const owner = get("storefront.catalog.ownerKey"),
          caller = get("ownerKey");
        if (
          owner !== unknown &&
          (typeof owner !== "string" ||
            !owner.trim() ||
            (typeof caller === "string" && owner !== caller))
        )
          errors.add(
            "Match the counted catalog owner to the checkout ownerKey",
          );
      }
    }
  }
  function raw(key: string) {
    if (
      call.reserialized?.(key) ||
      call.objectLiteral?.(key) ||
      call.isArray?.(key)
    )
      errors.add(
        "Verify the original raw webhook bytes before parsing or serializing",
      );
    if (key === "$self") stringValue(get(key), "raw payload");
    else text(key);
  }
  function square() {
    const mode = get("environment");
    if (mode === unknown) pending.add("environment");
    else if (mode === "sandbox" && prod)
      warnings.add("Confirm Square sandbox mode in production");
    else if (mode !== absent && mode !== "sandbox" && mode !== "production")
      errors.add("Choose production or sandbox for Square");
    if (has("baseUrl")) {
      endpoint("baseUrl");
      if (prod)
        warnings.add(
          "Confirm the Square endpoint override before sending credentials",
        );
    }
    callback("fetchImpl", true);
  }
  function storeMethods(key: string, names: string[]) {
    if (!object(key)) return;
    for (const name of names)
      callback(key === "$self" ? name : key + "." + name);
  }
  function nmiFeatures(...required: string[]) {
    const features = call
      .receiverMembers?.("profile.features")
      ?.map((f) => f.literal("$self"));
    if (!features || features.includes(unknown))
      pending.add("merchant capabilities");
    else
      for (const feature of required)
        if (!features.includes(feature))
          errors.add(
            "Enable the NMI " + feature + " capability for this operation",
          );
  }
  function nmiKey(key: string) {
    const value = receiver(key);
    if (value === unknown) pending.add(key);
    else if (typeof value !== "string" || !value.trim())
      errors.add("Configure NMI " + key);
  }
  function transactionId(value: ReturnType<typeof get>) {
    stringValue(value, "transaction ID");
    if (value === "." || value === "..") errors.add("Invalid transaction ID");
  }
  function dubowConfig() {
    for (const key of ["customerId", "contactId"]) {
      const value = arg(1, key);
      if (value === unknown) pending.add(key);
      else if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 1
      )
        errors.add("Use a positive Dubow " + key);
    }
    stringValue(arg(1, "shipMethod"), "shipMethod");
    const type = arg(1, "procurementType");
    if (type === unknown || type === absent)
      pending.add("per-line procurementType");
    else if (type !== "Custom" && type !== "Contract")
      errors.add("Confirm the Dubow procurementType");
  }
  function supplierOrder() {
    text("externalOrderId");
    required("recipient");
    lines("lines");
    if (flag("sandbox") === true && prod)
      warnings.add("Review sandbox orders in production");
  }
  function limitTo(value: ReturnType<typeof get>, max: number) {
    if (value === unknown) pending.add("limit");
    else if (
      value !== absent &&
      (typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 1 ||
        value > max)
    )
      errors.add("Use a limit from 1 to " + max);
  }
  const creditFactory = [
    "createCreditReconciliation",
    "createPostgresCreditWork",
    "createProviderBudget",
  ].includes(call.name);
  if (creditFactory && version && Bun.semver.satisfies(version, "<0.26.0"))
    errors.add("Upgrade Billing to 0.26 and migrate credit and budget storage");
  if (creditFactory && call.method) {
    const method = call.method;
    function amountAt(i: number, key?: string, min = 0) {
      const v = arg(i, key);
      if (v === unknown) pending.add(key ?? "amount");
      else if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min)
        errors.add("Invalid " + (key ?? "amount"));
      else return v;
    }
    function proof(i: number) {
      for (const k of ["actor", "reason", "evidence"])
        stringValue(
          arg(i, k),
          k,
          call.name === "createPostgresCreditWork" ? 128 : 512,
        );
    }
    function outcome(i: number, choices: string[]) {
      const v = arg(i);
      if (v === unknown) pending.add("outcome");
      else if (typeof v !== "string" || !choices.includes(v))
        errors.add("Invalid outcome");
    }
    if (call.name === "createProviderBudget") {
      for (const k of ["scope", "period"]) stringValue(arg(0, k), k, 512);
      if (method === "configure") {
        amountAt(0, "maxMicros");
        amountAt(0, "maxRequests");
      } else if (method !== "inspect") {
        for (const k of ["id", "requestDigest"]) stringValue(arg(0, k), k, 512);
        const maximum = amountAt(0, "maximumMicros", 1);
        if (
          method === "reserve" &&
          ["maxMicros", "maxRequests", "reserveMicros"].some(
            (k) => arg(0, k) !== absent && arg(0, k) !== unknown,
          )
        )
          errors.add(
            "Configure limits separately and enforce a per-call maximum",
          );
        if (method === "acknowledgeOverrun") {
          const actual = amountAt(1);
          if (
            maximum !== undefined &&
            actual !== undefined &&
            actual <= maximum
          )
            errors.add("Review requires an actual overrun");
          proof(2);
        }
        if (method === "settle" || method === "resolve") {
          outcome(
            1,
            method === "settle"
              ? ["fulfilled", "unknown", "rejected"]
              : ["fulfilled", "rejected"],
          );
          if (arg(1) === "unknown") {
            if (arg(2) === unknown) pending.add("unknown cost");
            else if (arg(2) !== null)
              errors.add("Unknown outcomes require null cost");
          } else if (
            arg(1) !== unknown &&
            amountAt(2) !== 0 &&
            arg(1) === "rejected" &&
            arg(2) !== unknown
          )
            errors.add("Rejected requests require zero cost");
          if (method === "resolve") proof(3);
        }
      }
    } else {
      stringValue(
        arg(0),
        "accountId",
        call.name === "createPostgresCreditWork" ? 128 : 256,
      );
      if (method === "reviewOpening") {
        proof(2);
        if (arg(1) === absent || arg(1) === null)
          errors.add("Supply the verified opening state");
        else pending.add("opening evidence");
      }
      if (call.name === "createPostgresCreditWork") {
        stringValue(arg(1), "workId", 128);
        if (method === "begin") {
          stringValue(arg(2), "request", 256);
          const estimate = amountAt(3, undefined, 1);
          if (arg(6) !== absent) {
            const cap = amountAt(6, "maxCredits", 1);
            if (cap !== undefined && estimate !== undefined && cap < estimate)
              errors.add("Metered ceiling is below reservation");
            if (typeof arg(5, "actorId") === "string")
              errors.add("Promotional work cannot use metered overages");
          }
        } else if (method === "record") {
          stringValue(arg(2), "eventId", 128);
          amountAt(3);
          stringValue(arg(4), "reference", 128);
          if (arg(5) !== absent) amountAt(5);
        } else {
          for (const k of ["effectId", "authorizationId"])
            stringValue(arg(2, k), k, 128);
          if (method !== "handoff")
            outcome(
              3,
              method === "resolveDeferred"
                ? ["succeeded", "failed"]
                : ["succeeded", "failed", "unknown"],
            );
          if (method === "resolveDeferred") {
            proof(5);
            amountAt(5, "charged");
            amountAt(5, "absorbed");
          }
        }
      }
    }
    return finish();
  }
  if (version) {
    const minimum =
      api === "createStorefrontFulfillmentService.audit" ||
      api === "createStorefrontFulfillmentService.inspect" ||
      api === "createStorefrontFulfillmentService.recover"
        ? "0.40.1-beta.69"
        : call.name === "createDubowFulfillment" ||
            api === "createDubowClient.readOrder"
          ? "0.2.0-beta.3"
          : api === "createCustomCatFulfillment.getOrderByExternalId"
            ? "0.6.20-beta.9"
            : api === "createEasyPostProvider.inspectLabel"
              ? "0.19.19-beta.6"
              : api === "createHttpProcurementAdapter.inspect"
                ? "0.2.0"
                : undefined;
    if (minimum && Bun.semver.satisfies(version, "<" + minimum))
      errors.add(
        "Upgrade the adapter to " + minimum + " or later for this operation",
      );
  }
  if (call.from === "@absolutejs/voice-openai") {
    const m = get("inputTranscriptionModel");
    if (m === unknown) pending.add("inputTranscriptionModel");
    else if (m !== absent && m !== null && m !== "gpt-transcribe")
      errors.add("Use gpt-transcribe or disable input transcription");
    if (version && Bun.semver.satisfies(version, "<0.2.0"))
      warnings.add("Migrate the legacy transcription default");
    return finish();
  }
  if (
    call.name === "openaiWhisper" ||
    call.name === "createManagedRAGMediaExtractor"
  ) {
    const live = call.name === "openaiWhisper";
    if (live && prod && version && Bun.semver.satisfies(version, ">=0.3.0"))
      errors.add("Voice Whisper is restricted to offline fixtures");
    if (version && Bun.semver.satisfies(version, live ? "<0.2.0" : "<0.36.0"))
      errors.add("Upgrade for managed transcription");
    storeMethods("gateway", ["transcribe"]);
    callback("authorize");
    const mode = get("gateway.mode");
    if (mode === unknown) pending.add("gateway.mode");
    else if (mode !== (live ? "turn" : "upload"))
      errors.add("Wrong transcription gateway mode");
    if (live) {
      for (const k of [
        "apiKey",
        "model",
        "baseUrl",
        "fetch",
        "responseFormat",
        "language",
        "temperature",
        "prompt",
      ])
        if (get(k) !== absent && get(k) !== unknown)
          errors.add("Remove legacy " + k);
      const bytes = get("maxBufferedBytes");
      if (bytes !== absent) {
        number("maxBufferedBytes", 2);
        if (typeof bytes === "number" && bytes > 1920000)
          errors.add("Turn exceeds 60 seconds");
      }
    }
    return finish();
  }
  if (call.name.endsWith("Transcriber")) {
    const m = get("defaultModel");
    if (call.name === "openaiTranscriber") {
      if (m === unknown) pending.add("defaultModel");
      else if (m !== absent && m !== "gpt-transcribe")
        errors.add("Use gpt-transcribe JSON");
    } else text("defaultModel");
    if (prod)
      warnings.add("Direct transcription requires host Billing and recovery");
    return finish();
  }
  if (
    call.from === "@absolutejs/documents" ||
    call.from === "@absolutejs/rag"
  ) {
    if (call.name === "createManagedRAGPDFExtractor") {
      if (version && Bun.semver.satisfies(version, "<0.35.0"))
        errors.add("Upgrade RAG to 0.35 for managed PDFs");
      storeMethods("gateway", ["extract"]);
      callback("authorize");
    } else if (call.name.endsWith("Extractor")) {
      const value = get("trust");
      if (value === unknown) pending.add("trust");
      else if (value !== "local")
        errors.add(
          "Declare local trust only for local extraction or migrate to the durable gateway",
        );
      if (prod)
        warnings.add("Confirm this extractor only runs trusted local work");
    } else {
      text("defaultModel");
      const model = get("defaultModel");
      if (
        typeof model === "string" &&
        /latest|^gemini-2\.|^claude-3/i.test(model)
      )
        errors.add("Replace retired or redirected OCR model");
      if (prod) warnings.add("Direct OCR has no managed Gateway protection");
    }
    return finish();
  }
  if (call.from === "@absolutejs/ai-gateway") {
    if (call.name === "createReplicateMediaGateway") {
      if (version && Bun.semver.satisfies(version, "<0.7.0"))
        errors.add("Upgrade AI Gateway to 0.7 for fixed media terms");
      if (call.method === "approve") {
        for (const k of [
          "actor",
          "jobId",
          "period",
          "authorizationId",
          "prompt",
        ])
          stringValue(get(k), k, k === "prompt" ? 4096 : 128);
        number("deadline");
        const d = get("deadline");
        if (
          typeof d === "number" &&
          (d <= Date.now() + 6000 || d > Date.now() + 86400000)
        )
          errors.add("Allow more than six seconds and at most one day");
        for (const k of [
          "url",
          "model",
          "maximumMicros",
          "input",
          "providerOptions",
        ])
          if (has(k) && get(k) !== unknown)
            errors.add("Remove unsupported " + k);
        return finish();
      }
      if (call.method === "runWorker") {
        number("intervalMs", 250);
        const v = get("intervalMs");
        if (typeof v === "number" && v > 60000)
          errors.add("Poll at least once a minute");
        required("signal");
        callback("onError");
        return finish();
      }
      if (!call.method) {
        text("tenant");
        secret("apiToken");
        required("encryptionKey");
        if (typeof get("encryptionKey") === "string")
          errors.add("Supply 32 secret bytes from a key manager");
        if (prod && typeof get("apiToken") === "string")
          errors.add("Keep Replicate credentials outside source");
        storeMethods("client", ["query", "transaction"]);
        storeMethods("blob", ["put", "getStream"]);
        for (const k of ["account", "contractId", "approvedBy"])
          text("terms." + k);
        for (const k of ["validFrom", "expiresAt", "fixedMicros"])
          number("terms." + k);
        for (const [key, values] of Object.entries({
          billing: ["binding-single-output-all-inclusive"],
          currency: ["USD"],
          accountType: ["organization", "user"],
          model: [
            "black-forest-labs/flux-1.1-pro",
            "minimax/video-01-director",
          ],
        })) {
          const k = "terms." + key,
            v = get(k);
          if (v === unknown) pending.add(k);
          else if (typeof v !== "string" || !values.includes(v))
            errors.add("Unsupported or missing " + k);
        }
        const start = get("terms.validFrom"),
          end = get("terms.expiresAt");
        if (
          typeof start === "number" &&
          typeof end === "number" &&
          (start >= end || start > Date.now() || end <= Date.now())
        )
          errors.add("Use active account terms for new jobs");
        if (prod)
          warnings.add(
            "Verify the binding Replicate contract, encrypted Blob retention and supervised worker for each active route",
          );
        return finish();
      }
    }
    if (
      call.name === "createMediaGateway" ||
      call.name === "createReplicateMediaGateway"
    ) {
      if (version && Bun.semver.satisfies(version, "<0.6.0"))
        errors.add("Upgrade AI Gateway to 0.6 for durable media jobs");
      if (call.method === "enqueue") {
        for (const k of [
          "jobId",
          "authorizationId",
          "model",
          "period",
          "inputHash",
        ])
          text(k);
        number("maximumMicros");
        number("deadline");
        const hash = get("inputHash");
        if (typeof hash === "string" && !/^[a-f0-9]{64}$/.test(hash))
          errors.add("Invalid protected input digest");
        const end = get("deadline");
        if (
          typeof end === "number" &&
          (end <= Date.now() || end > Date.now() + 86400000)
        )
          errors.add("Set a future deadline within 24 hours");
      } else {
        for (const k of ["tenant", "account", "route"]) text(k);
        const kind = get("kind");
        if (kind === unknown) pending.add("kind");
        else if (kind !== "image" && kind !== "video")
          errors.add("Select image or video");
        storeMethods("client", ["query", "transaction"]);
        storeMethods("adapter", [
          "authorize",
          "submit",
          "lookup",
          "cancel",
          "download",
        ]);
        storeMethods("storage", ["load", "save"]);
        if (prod)
          warnings.add(
            "Verify host cost enforcement, durable worker scheduling and protected media storage",
          );
      }
      return finish();
    }
    const speech = call.name === "createTranscriptionGateway";
    if (speech && version && Bun.semver.satisfies(version, "<0.5.0"))
      errors.add("Upgrade AI Gateway to 0.5 for transcription");
    const ocr = call.name === "createOCRGateway";
    if (ocr && version && Bun.semver.satisfies(version, "<0.4.0"))
      errors.add("Upgrade AI Gateway to 0.4 for managed PDFs");
    const embedding = call.name === "createEmbeddingGateway";
    const rerank = call.name === "createRerankGateway";
    if (rerank && version && Bun.semver.satisfies(version, "<0.3.0"))
      errors.add("Upgrade AI Gateway to 0.3 or newer");
    if (embedding && version && Bun.semver.satisfies(version, "<0.2.0"))
      errors.add("Upgrade AI Gateway to 0.2 or later");
    const exact = (key: string, expected: string | boolean) => {
      const v = get(key);
      if (v === unknown) pending.add(key);
      else if (v !== expected) errors.add("Unsupported or missing " + key);
    };
    if (
      (speech && call.method === "transcribe") ||
      call.method === "run" ||
      (ocr && call.method === "extract")
    ) {
      for (const k of ["scope", "period", "authorizationId", "runId"]) text(k);
      for (const k of ["maxMicros", "maxRequests", "expiresAt"]) number(k);
      if (speech) {
        text("sha256");
        const hash = get("sha256");
        if (typeof hash === "string" && !/^[a-f0-9]{64}$/.test(hash))
          errors.add("Invalid audio digest");
        return finish();
      }
      if (!embedding && !rerank && !speech) {
        number("maxOutputTokens", 16);
        const max = get("maxOutputTokens");
        if (typeof max === "number" && max > 128000)
          errors.add("Output cap exceeds the pinned model limit");
      }
      if (ocr) return finish();
      const work = call.argumentCallback?.(1);
      if (work === unknown) pending.add("work");
      else if (work !== true) errors.add("Provide a run callback");
    } else {
      storeMethods("client", ["query", "transaction"]);
      for (const k of ["project", "organization", "apiKey"]) text(k);
      if (prod && typeof get("apiKey") === "string")
        errors.add("Keep the provider credential outside source");
      if (ocr) {
        text("tenant");
        const mode = get("mode");
        if (mode === unknown) pending.add("mode");
        else if (mode !== "page" && mode !== "whole-pdf")
          errors.add("Select page or whole-pdf");
        for (const key of ["maxFileBytes", "maxPages", "maxOutputBytes"]) {
          number(key);
          const value = get(key);
          if (
            typeof value === "number" &&
            value > (key === "maxPages" ? 1000 : 16777216)
          )
            errors.add("Exceeded " + key);
        }
        storeMethods("outputs", ["load", "save"]);
      }
      if (speech) {
        text("tenant");
        const mode = get("mode");
        if (mode === unknown) pending.add("mode");
        else if (mode !== "upload" && mode !== "turn")
          errors.add("Select upload or turn");
        for (const [key, max] of [
          ["maxSeconds", mode === "turn" ? 60 : 600],
          ["maxFileBytes", 33554432],
          ["maxOutputBytes", 4194304],
        ] as const) {
          number(key);
          const v = get(key);
          if (typeof v === "number" && v > max) errors.add("Exceeded " + key);
        }
        storeMethods("outputs", ["load", "save"]);
        exact("price.model", "gpt-transcribe");
        exact("price.billing", "ceil-seconds-per-file");
        exact("receipt", "accept-direct-https");
      } else if (rerank) {
        exact("price.model", "rerank-2");
        exact("price.billing", "flat-voyage-rerank");
        exact("receipt", "accept-direct-https");
        number("maxCandidates");
        const n = get("maxCandidates");
        if (typeof n === "number" && n > 1000)
          errors.add("Voyage accepts at most 1,000 candidates");
      } else if (embedding) {
        exact("receipt", "accept-direct-https");
        number("dimensions");
        const model = get("price.model"),
          size = get("dimensions");
        if (model === unknown) pending.add("price.model");
        else if (
          model !== "text-embedding-3-small" &&
          model !== "text-embedding-3-large"
        )
          errors.add("Unsupported embedding model");
        if (
          typeof size === "number" &&
          size > (model === "text-embedding-3-small" ? 1536 : 3072)
        )
          errors.add("Embedding dimensions exceed the model limit");
        exact("price.billing", "flat-embedding-input");
      } else {
        exact("storage", "accept-openai-retention");
        exact("zeroDataRetention", false);
      }
      exact("budgetRounding", "ceil-per-attempt");
      if (object("price")) {
        for (const k of [
          "version",
          "termsId",
          "approvedBy",
          "project",
          "organization",
        ])
          text("price." + k);
        for (const k of ["project", "organization"]) {
          const a = get(k),
            b = get("price." + k);
          if (typeof a === "string" && typeof b === "string" && a !== b)
            errors.add("Price account mismatch");
        }
        exact("price.currency", "USD");
        number("price.expiresAt");
        number(
          speech ? "price.microsPerMinute" : "price.inputMicrosPerMillion",
        );
        number("price.validFrom", 0);
        if (!embedding && !rerank && !speech) {
          exact("price.model", "gpt-5.4-mini-2026-03-17");
          exact("price.tier", "default");
          exact("price.billing", ocr ? "flat-multimodal" : "flat-text-only");
          number("price.outputMicrosPerMillion");
          number("price.cachedMicrosPerMillion", 0);
        }
        const from = get("price.validFrom"),
          to = get("price.expiresAt"),
          cached = get("price.cachedMicrosPerMillion"),
          regular = get("price.inputMicrosPerMillion");
        if (
          typeof from === "number" &&
          typeof to === "number" &&
          (from > Date.now() || to <= Math.max(from, Date.now() + 60000))
        )
          errors.add("Price is outside its dispatch window");
        if (
          typeof cached === "number" &&
          typeof regular === "number" &&
          cached > regular
        )
          errors.add("Cached input exceeds the approved maximum");
      }
      if (prod)
        warnings.add(
          speech
            ? "Confirm protected storage, duration evidence, host price terms and reviewed recovery"
            : ocr
              ? "Verify protected output storage, Poppler, separate page and PDF budgets and reviewed recovery"
              : rerank
                ? "Verify the Voyage key belongs to the approved account and use audited review for missing direct receipts. Local evidence cannot be retrieved from Voyage."
                : embedding
                  ? "Require a trusted direct receipt, immutable prices, a durable review workflow and RAG 0.33.1 or newer for retrieval"
                  : "Verify provider storage acceptance, immutable account pricing and PostgreSQL recovery before enabling paid text",
        );
    }
    return finish();
  }
  if (call.from === "@absolutejs/billing/spend") {
    if (version && Bun.semver.satisfies(version, "<0.27.0"))
      errors.add("Install Billing 0.27 or newer for spend admission");
    if (api === "withSpendRun") {
      storeMethods("client", ["query", "transaction"]);
      for (const key of ["scope", "period", "runId", "authorizationId"])
        text(key);
      number("maxMicros");
      number("maxRequests");
      callback("approve");
      callback("lookup");
      if (prod)
        warnings.add(
          "Verify that the gateway binds and caps each exact request before dispatch and independently confirms actual cost",
        );
    } else if (api === "reviewSpendRun") {
      storeMethods("$self", ["query", "transaction"]);
      stringValue(arg(1), "runId");
      for (const key of ["actor", "reason", "evidence"])
        stringValue(arg(2, key), key);
      warnings.add(
        "Fence the original worker before reviewing every outstanding permit",
      );
    } else if (api === "paidTool") {
      text("$self");
    } else {
      const kind = get("kind");
      if (kind === unknown) pending.add("kind");
      else if (kind !== "local" && kind !== "synthetic")
        errors.add("Use a local or synthetic zero-cost route");
      if (get("maxMicros") === unknown) pending.add("maxMicros");
      else if (get("maxMicros") !== 0) errors.add("Require a zero allowance");
      callback("allow");
      if (
        prod &&
        (kind === "synthetic" || api === "installSyntheticSpendForTests")
      )
        errors.add("Remove synthetic spending from production");
      else if (prod)
        warnings.add(
          "Allow only verified local routes with no paid network access",
        );
    }
    if (
      api === "withSpendRun" ||
      api === "withZeroCostSpend" ||
      api === "paidTool"
    ) {
      const fn = call.argumentCallback?.(1);
      if (fn === unknown) pending.add("operation");
      else if (fn !== true) errors.add("Provide an operation callback");
    }
    return finish();
  }
  switch (api) {
    case "createStorefrontFulfillmentService":
      required("db");
      callback("providerFor");
      callback("installationFor", true);
      gate("credentialAvailable");
      callback("prepare");
      callback("now", true);
      limit("leaseMs");
      limit("reconcileMs");
      flag("enabled");
      if (flag("allowRecovery") === true && prod)
        warnings.add("Restrict fulfillment recovery to authorized operators");
      if (prod && version && Bun.semver.satisfies(version, "<0.40.1-beta.69"))
        warnings.add(
          "Upgrade Commerce before retrying uncertain fulfillment submissions",
        );
      break;
    case "createStorefrontFulfillmentService.inspect":
    case "createStorefrontFulfillmentService.audit":
    case "createStorefrontFulfillmentService.recover":
    case "createStorefrontFulfillmentService.runCycle": {
      const enabled = receiver("enabled");
      if (enabled === unknown) pending.add("enabled");
      else if (enabled !== true)
        errors.add("Enable fulfillment for provider readback and processing");
      if (call.method === "runCycle") {
        stringValue(arg(0), "workerId");
        limitTo(arg(1), 100);
      } else {
        text("ownerKey");
        if (call.method === "audit") limitTo(get("limit"), 50);
        else text("jobId");
        if (call.method === "recover") {
          const allowed = receiver("allowRecovery");
          if (allowed === unknown) pending.add("allowRecovery");
          else if (allowed !== true)
            errors.add(
              "Use an authorized fulfillment service with allowRecovery enabled",
            );
          stringValue(get("operatorId"), "operatorId", 160);
          text("expectedExternalOrderId");
          text("expectedProviderOrderId");
        }
      }
      break;
    }
    case "createStorefrontFulfillmentService.retry":
    case "createStorefrontFulfillmentService.quarantine":
      stringValue(arg(0), "ownerKey");
      stringValue(arg(1), "jobId");
      if (call.method === "quarantine") stringValue(arg(2), "reason");
      else if (prod)
        warnings.add(
          "Retry only preflight failures. Reconcile uncertain submissions first",
        );
      break;
    case "createDubowClient":
    case "createDubowFulfillment":
      number("userId");
      secret("password");
      if (has("baseUrl")) endpoint("baseUrl");
      if (flag("sandbox") === true && prod)
        warnings.add("Review Dubow sandbox usage");
      callback("fetch", true);
      if (call.name === "createDubowFulfillment") dubowConfig();
      break;
    case "createDubowClient.readOrder": {
      const customer = arg(0);
      if (customer === unknown) pending.add("customerId");
      else if (
        typeof customer !== "number" ||
        !Number.isSafeInteger(customer) ||
        customer < 1
      )
        errors.add("Check Dubow customerId");
      if (has("CustomerPo") === has("OrderID")) {
        if (get("CustomerPo") === unknown || get("OrderID") === unknown)
          pending.add("lookup");
        else errors.add("Supply exactly one Dubow CustomerPo or OrderID");
      } else if (has("CustomerPo")) text("CustomerPo");
      else number("OrderID");
      break;
    }
    case "createDubowClient.submitOrders":
      if (call.members?.("$self", "list")?.length === 0)
        errors.add("Provide at least one order");
      if (prod)
        warnings.add(
          "Keep each customer PO stable and inspect its status after a timeout",
        );
      break;
    case "validateDubowOrder":
    case "serializeDubowOrder":
      dubowConfig();
      supplierOrder();
      break;
    case "createCustomCatFulfillment":
    case "createEasyPostProvider":
      if (prod && typeof get("apiKey") === "string")
        warnings.add("Load the provider API key outside source");
      if (call.name === "createCustomCatFulfillment") {
        limit("timeoutMs");
        callback("fetch", true);
        if (has("baseUrl")) endpoint("baseUrl");
        if (flag("sandbox") === true && prod)
          warnings.add("Review CustomCat sandbox usage");
      }
      if (!errors.size && !warnings.size && !pending.size) return;
      break;
    case "createCustomCatFulfillment.submitOrder":
    case "createDubowFulfillment.submitOrder":
      supplierOrder();
      break;
    case "createCustomCatFulfillment.getOrder":
    case "createCustomCatFulfillment.getOrderByExternalId":
    case "createDubowFulfillment.getOrder":
    case "createDubowFulfillment.getOrderByExternalId":
      stringValue(arg(0), "order ID");
      if (
        api === "createDubowFulfillment.getOrder" &&
        typeof arg(0) === "string" &&
        !/^[1-9][0-9]*$/.test(String(arg(0)))
      )
        errors.add("Use a numeric Dubow order ID or look up the customer PO");
      break;
    case "createEasyPostProvider.buyLabel":
    case "createEasyPostProvider.inspectLabel":
      text("shipmentId");
      text("rateId");
      if (version && Bun.semver.satisfies(version, "<0.19.19-beta.6"))
        warnings.add(
          "Upgrade EasyPost for exact-rate lookup and label recovery",
        );
      break;
    case "createEasyPostProvider.buyCheapestLabel":
      required("from");
      required("to");
      required("parcel");
      if (prod)
        warnings.add(
          "Persist shipment and rate IDs before buying a label that might need recovery",
        );
      break;
    case "createHttpProcurementAdapter": {
      text("id");
      endpoint("url", "procurement endpoint", true);
      callback("fetchImpl", true);
      if (has("token")) secret("token");
      if (has("statusUrl")) {
        endpoint("statusUrl", "receipt endpoint", true);
        const url = get("url"),
          status = get("statusUrl");
        if (typeof url === "string" && typeof status === "string") {
          try {
            if (new URL(url).origin !== new URL(status).origin)
              errors.add("Use same-origin procurement and receipt endpoints");
          } catch {
            errors.add("Invalid procurement URL");
          }
        }
      } else if (prod)
        warnings.add("Configure a trusted statusUrl for procurement readback");
      break;
    }
    case "createHttpProcurementAdapter.inspect":
    case "createHttpProcurementAdapter.transmit": {
      text("reference");
      text("payload");
      stable(get("idempotencyKey"), "idempotencyKey");
      const key = get("idempotencyKey");
      if (typeof key === "string" && !/^[!-~]{1,200}$/.test(key))
        errors.add("Use a printable ASCII idempotencyKey without spaces");
      const kind = get("kind"),
        type = get("contentType");
      if (kind === unknown || type === unknown) pending.add("document kind");
      else if (
        typeof kind !== "string" ||
        !/^(x12-(810|850|855|856)|cxml-(order-request|punchout-order-message|punchout-setup-response))$/.test(
          kind,
        ) ||
        type !== (kind.startsWith("x12-") ? "application/edi-x12" : "text/xml")
      )
        errors.add("Match procurement kind and contentType");
      if (call.method === "inspect" && receiver("statusUrl") === absent)
        errors.add("Configure a procurement statusUrl");
      break;
    }
    case "buildCxmlOrderRequest":
      secret("sharedSecret");
      text("orderId");
      text("supplierDomain");
      text("buyerCookie");
      text("deliverTo");
      currencies("currency");
      lines("items");
      break;
    case "createNmiPayment": {
      if (object("profile")) {
        endpoint("profile.gatewayBase");
        const base = get("profile.gatewayBase");
        if (typeof base === "string")
          try {
            const url = new URL(base);
            if (url.protocol !== "https:" || url.pathname !== "/" || url.search)
              errors.add(
                "Use a trusted HTTPS gateway origin without paths or queries",
              );
          } catch {
            errors.add("Invalid NMI gateway origin");
          }
        const features = call.members?.("profile.features", "list");
        if (!features && get("profile.features") === unknown)
          pending.add("profile.features");
        else if (!features?.length)
          errors.add("Configure the merchant feature list");
        for (const row of features ?? []) {
          const feature = row.literal("$self");
          if (feature === unknown) pending.add("profile.features");
          else if (
            ![
              "query",
              "vault",
              "sale",
              "validation",
              "refund",
              "void",
              "threeDS",
              "invoices",
              "classicInvoiceUpdate",
              "products",
            ].some((f) => f === feature)
          )
            errors.add("Check NMI feature names");
        }
      }
      if (!has("apiKey") && !has("queryKey"))
        errors.add("Configure apiKey or queryKey for enabled NMI operations");
      for (const key of ["apiKey", "queryKey"]) if (has(key)) secret(key);
      callback("fetchImpl", true);
      callback("mutationsDisabled", true);
      break;
    }
    case "verifyNmiSignature":
      raw("$self");
      stringValue(arg(1), "Webhook-Signature");
      stringValue(arg(2), "NMI webhook secret");
      if (prod && typeof arg(2) === "string")
        warnings.add("Load NMI signing secrets outside source");
      break;
    case "createNmiPayment.queryTransaction":
    case "createNmiPayment.queryTransactionByOrderId":
    case "createNmiPayment.readSettlement":
      nmiKey("queryKey");
      nmiFeatures("query");
      if (api.endsWith("ByOrderId")) stringValue(arg(0), "merchant order ID");
      else transactionId(arg(0));
      if (
        api.endsWith("readSettlement") &&
        version &&
        Bun.semver.satisfies(version, "<0.1.0-beta.3")
      )
        errors.add("Upgrade Commerce NMI for settlement readback");
      break;
    case "createNmiPayment.chargeNewCard":
    case "createNmiPayment.chargeSavedCard":
    case "createNmiPayment.chargeSavedCardCustomerInitiated":
    case "createNmiPayment.validateNewCard": {
      const validate = api.endsWith("validateNewCard");
      nmiKey("apiKey");
      nmiFeatures(validate ? "validation" : "sale", "vault");
      if (!validate) number("amountCents");
      text("customerVaultId");
      if (has("threeDS")) nmiFeatures("threeDS");
      if (api.endsWith("NewCard")) {
        secret("paymentToken");
      } else text("initialTransactionId");
      if (!has("externalId"))
        warnings.add(
          "Bind the NMI externalId to a trusted order for reconciliation",
        );
      else text("externalId");
      for (const k of [
        "cardNumber",
        "cvv",
        "ccnumber",
        "cc_number",
        "cvc",
        "pan",
      ])
        if (has(k) && get(k) !== unknown)
          errors.add("Use hosted payment tokens instead of card fields");
      break;
    }
    case "createNmiPayment.refundTransaction":
      nmiKey("apiKey");
      nmiFeatures("refund");
      transactionId(get("transactionId"));
      if (has("amountCents")) number("amountCents");
      break;
    case "createNmiPayment.voidTransaction":
      nmiKey("apiKey");
      nmiFeatures("void");
      transactionId(arg(0));
      break;
    case "createStripePayment.readSubscription": {
      const id = arg(0);
      stringValue(id, "Stripe subscription ID");
      if (typeof id === "string" && !/^sub_[a-zA-Z0-9]+$/.test(id))
        errors.add("Check the Stripe subscription ID");
      if (version && Bun.semver.satisfies(version, "<0.25.1-beta.20"))
        errors.add("Upgrade Commerce Stripe for live subscription reads");
      break;
    }
    case "createStripePayment.readDispute": {
      const id = arg(0);
      stringValue(id, "Stripe dispute ID");
      if (typeof id === "string" && !/^dp_[a-zA-Z0-9_]+$/.test(id))
        errors.add("Check the Stripe dispute ID");
      if (version && Bun.semver.satisfies(version, "<0.25.1-beta.19"))
        errors.add("Upgrade Commerce Stripe for live dispute reads");
      break;
    }
    case "createStripePayment.readSettlement":
      stringValue(arg(0), "checkout session ID");
      if (version && Bun.semver.satisfies(version, "<0.25.1-beta.18"))
        errors.add("Upgrade Commerce Stripe for settlement readback");
      break;
    case "createStorefrontPaymentReconciliation":
      required("db");
      callback("readerFor");
      callback("providerFor", true);
      callback("nmiOrderIdFor", true);
      if (flag("allowRecovery") === true && prod)
        warnings.add(
          "Restrict recovery to an authorized operator and verify fulfillment history",
        );
      limit("stalledAfterMs");
      break;
    case "createStorefrontPaymentReconciliation.audit":
    case "createStorefrontPaymentReconciliation.inspect":
    case "createStorefrontPaymentReconciliation.recover": {
      text("ownerKey");
      text("installationId");
      if (api.endsWith(".audit")) {
        limit("limit");
        const size = get("limit");
        if (typeof size === "number" && size > 50)
          errors.add("Limit audit pages to 50 checkouts");
      } else text("checkoutIntentId");
      if (api.endsWith(".recover")) {
        const enabled = receiver("allowRecovery");
        if (enabled === unknown) pending.add("allowRecovery");
        else if (enabled !== true)
          errors.add("Enable allowRecovery on the operator service");
        stringValue(get("operatorId"), "operatorId", 160);
        text("expectedReference");
        if (supplied("expectedGiftCardOrderId")) {
          giftVersion();
          text("expectedGiftCardOrderId");
          if (
            supplied("expectedDiscountOrderId") ||
            supplied("expectedInventoryOrderId")
          )
            errors.add("Review one hold at a time");
        }
        if (supplied("expectedDiscountOrderId")) {
          text("expectedDiscountOrderId");
          if (supplied("expectedInventoryOrderId"))
            errors.add("Review one hold at a time");
          if (version && Bun.semver.satisfies(version, "<0.40.1-beta.71"))
            errors.add("Upgrade Commerce for discount review recovery");
        }
        if (supplied("expectedInventoryOrderId")) {
          text("expectedInventoryOrderId");
          if (version && Bun.semver.satisfies(version, "<0.40.1-beta.70"))
            errors.add("Upgrade Commerce for inventory review recovery");
        }
      }
      break;
    }
    case "createWallet":
    case "inspectWalletFundingPolicy": {
      if (
        prod &&
        version &&
        Bun.semver.satisfies(
          version,
          pkg === "@absolutejs/agent" ? "<0.41.0" : "<0.12.0",
        )
      )
        warnings.add("Upgrade for atomic funding enforcement");
      const ref = call.factory("$self");
      if (
        typeof ref === "object" &&
        !ref.asValue &&
        rules.get(ref.from) === wallet &&
        [
          "createPostgresWalletStore",
          "createDrizzleWalletStore",
          "createMemoryWalletStore",
        ].includes(ref.name)
      ) {
        if (prod && ref.name === "createMemoryWalletStore")
          warnings.add("Use a durable wallet store in production");
      } else if (object("$self")) {
        const native = flag("atomicFundingPolicy");
        if (native === true)
          warnings.add(
            "Verify the native store enforces policy and journal writes atomically",
          );
        else if (native === unknown && !has("withFundingTransaction"))
          pending.add("funding policy");
        else if (!has("withFundingTransaction"))
          warnings.add(
            "Provide withFundingTransaction before using custom store funding",
          );
        else callback("withFundingTransaction");
      }
      break;
    }
    case "createWallet.fund":
    case "createWallet.applyFundingEvent":
    case "inspectWalletFunding":
      if (
        call.method &&
        receiver("withFundingTransaction") === absent &&
        (receiver("atomicFundingPolicy") === absent ||
          receiver("atomicFundingPolicy") === false)
      )
        errors.add("Provide withFundingTransaction for custom store funding");
      funding();
      break;
    case "toWalletFundingEvent":
      accounts();
      break;
    case "createAgentWallet": {
      required("wallet");
      text("revenueAccountId");
      callback("resolveMerchantAccount");
      callback("now", true);
      if (has("agency") && object("agency")) {
        callback("agency.actor");
        required("agency.enforcement");
      }
      const store = call.factory("store");
      if (
        prod &&
        typeof store === "object" &&
        rules.get(store.from) === wallet &&
        store.name === "createMemoryAgentWalletStore"
      )
        warnings.add("Use durable mandate storage in production");
      required("store");
      if (object("signer")) {
        callback("signer.sign");
        gate("signer.verify");
      }
      break;
    }
    case "createAgentWallet.quoteSpend":
    case "createAgentWallet.requestSpend":
      for (const k of [
        "agentId",
        "action",
        "allowanceId",
        "merchantId",
        "cartHash",
        "currency",
        "expiresAt",
      ])
        text(k);
      number("amountCents");
      stable(get("idempotencyKey"), "idempotencyKey");
      break;
    case "createHmacSpendMandateSigner":
      if (
        get("$self") !== unknown ||
        call.isArray?.("$self") ||
        call.objectLiteral?.("$self")
      )
        errors.add("Supply private key bytes to the mandate signer");
      else pending.add("signing key bytes");
      break;
    case "createStripeWalletAdapter":
      if (!prod || typeof get("webhookSecret") !== "string") return;
      warnings.add("Load webhookSecret outside source");
      break;
    case "createStripeWalletAdapter.createFundingCheckout":
      number("amountCents");
      text("ownerId");
      text("userSub");
      endpoint("successUrl");
      endpoint("cancelUrl");
      stable(get("idempotencyKey"), "idempotencyKey", true);
      break;
    case "createStripeWalletAdapter.verifyWebhook":
    case "createStripeWalletAdapter.verifyAndNormalizeWebhook":
    case "createStripePayment.verifyWebhook":
    case "createStripePayment.verifyEvent":
    case "createSquareTerminal.verifyWebhook":
      raw("$self");
      stringValue(arg(1), "signature");
      if (api === "createSquareTerminal.verifyWebhook") {
        if (receiver("webhookSignatureKey") === absent)
          errors.add("Supply webhookSignatureKey to the terminal");
        if (arg(2) === absent && receiver("webhookUrl") === absent)
          errors.add("Supply the signed Square webhook URL");
      }
      break;
    case "createPostgresStripeWalletReceipts":
      storeMethods("$self", ["query"]);
      break;
    case "probeStripeWalletWebhook":
    case "createStripeWalletReconciler": {
      required("stripe");
      secret("webhookSecret");
      if (api === "probeStripeWalletWebhook") break;
      text("endpointId");
      endpoint("endpointUrl");
      const id = get("endpointId");
      if (typeof id === "string" && !/^we_[a-zA-Z0-9_]+$/.test(id))
        errors.add("Use a Stripe endpoint ID");
      if (required("livemode") && flag("livemode") === false && prod)
        errors.add("Require live Stripe reconciliation in production");
      if (has("receipts")) storeMethods("receipts", ["read", "record"]);
      if (has("receiptSecret")) {
        secret("receiptSecret");
        distinct("receiptSecret", "webhookSecret");
        const value = get("receiptSecret");
        if (typeof value === "string" && value.length < 32)
          errors.add("Use a receiptSecret of at least 32 characters");
      } else if (prod)
        warnings.add(
          "Keep a separate stable receiptSecret across endpoint key rotations",
        );
      break;
    }
    case "createStripeWalletReconciler.reconcile": {
      required("store");
      text("eventId");
      for (const [k, pattern] of [
        ["eventId", /^evt_[a-zA-Z0-9_]+$/],
        ["payoutId", /^po_[a-zA-Z0-9_]+$/],
        ["order.sessionId", /^cs_[a-zA-Z0-9_]+$/],
      ] as const) {
        const value = get(k);
        if (typeof value === "string" && !pattern.test(value))
          errors.add("Check the Stripe identifier in " + k);
      }
      if (object("order")) {
        accounts("order.");
        text("order.sessionId");
        text("order.ownerId");
        text("order.userSub");
        number("order.amountCents");
      }
      const receipts = receiver("receipts"),
        proof = get("receipt");
      if (receipts === absent || receipts === null) {
        if (proof === unknown) pending.add("receipt");
        else if (typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof))
          errors.add(
            "Supply the signed delivery receipt or configure a receipt store",
          );
      } else if (receipts === unknown) pending.add("receipt source");
      break;
    }
    case "createCreditReconciliation":
    case "createPostgresCreditAccountStore":
    case "createPostgresCreditWork":
    case "createProviderBudget":
    case "createPostgresCheckoutHandoffs": {
      storeMethods("$self", ["query", "transaction"]);
      if (api === "createPostgresCheckoutHandoffs") {
        const clock = call.argumentCallback?.(1);
        if (clock === false) errors.add("Use a clock callback");
      } else {
        const ns = arg(1);
        if (ns === unknown) pending.add("schema or table");
        else if (
          ns !== absent &&
          (typeof ns !== "string" || !/^[a-z][a-z0-9_]*$/.test(ns))
        )
          errors.add("Use a simple lowercase schema or table name");
      }
      break;
    }
    case "createUsageLedger":
      if (object("store")) {
        callback("store.commit");
        callback("store.rollup", true);
        callback("store.spentSince", true);
      }
      limit("creditPegSubUnits");
      callback("onRollupError", true);
      break;
    case "createPaidWorkPolicy":
      callback("currentWork");
      callback("withWork");
      break;
    case "createCreditAccountLedger":
      storeMethods("$self", ["transaction", "read", "initialize"]);
      break;
    case "createCreditAccountLedger.execute":
    case "createCreditAccountLedger.receipt":
      credit(0);
      break;
    case "inspectCreditReceipt":
      credit(1);
      break;
    case "checkoutHandoffUrl":
      endpoint("$self", "checkout landing URL", true);
      token(1, "code");
      break;
    case "checkoutSameOrigin":
      endpoint("origin", "checkout origin", false, arg(1));
      break;
    case "createPostgresCheckoutHandoffs.issue":
      stringValue(arg(0), "accountId");
      quote();
      if (arg(2) !== absent) {
        stringValue(arg(2, "workId"), "workId", 128);
        const path = arg(2, "returnPath");
        if (path === unknown) pending.add("returnPath");
        else if (
          typeof path !== "string" ||
          path.length > 2048 ||
          !/^\/(?!\/)/.test(path) ||
          /[\\\x00-\x20]/.test(path)
        )
          errors.add("Use a root-relative checkout returnPath");
      }
      break;
    case "createPostgresCheckoutHandoffs.exchange":
      token(0, "code");
      break;
    case "createPostgresCheckoutHandoffs.authorize":
      session();
      break;
    case "createPostgresCheckoutHandoffs.lockPayment":
      session();
      stringValue(arg(2), "expectedId");
      break;
    case "createPostgresCheckoutHandoffs.selectQuote":
      session();
      stringValue(arg(2), "expectedId");
      quote();
      break;
    case "setReferredBy":
    case "getLoyaltyByReferralCode":
    case "addLoyaltyPoints":
    case "spendLoyaltyPoints":
      errors.add(
        "Replace legacy loyalty helpers with scoped enrollment, checkout rewards and atomic redeemLoyalty in Commerce beta.73",
      );
      break;
    case "upsertMembership":
    case "listMemberships":
    case "setMembershipStatus":
      errors.add(
        "Migrate email memberships explicitly with bindMembership and reconcileMembership",
      );
      break;
    case "bindMembership":
    case "auditMemberships":
    case "getMembership":
    case "syncMembershipCredit":
    case "reconcileMembershipEvent":
    case "reconcileMembership": {
      if (version && Bun.semver.satisfies(version, "<0.40.1-beta.77"))
        errors.add(
          "Upgrade to Commerce beta.77 and migrate legacy memberships",
        );
      if (get("$self") !== unknown || call.isArray?.("$self"))
        errors.add("Use scoped membership options after db");
      stringValue(get("ownerKey"), "ownerKey", 160);
      if (api === "auditMemberships") {
        limitTo(get("limit"), 50);
        break;
      }
      text("installationId");
      if (api === "reconcileMembershipEvent") {
        text("provider");
        break;
      }
      text("customerId");
      text("planId");
      if (api === "bindMembership") {
        for (const field of [
          "subscriptionId",
          "priceId",
          "provider",
          "providerCustomerId",
        ])
          text(field);
        if (has("allowance")) number("allowance", 0);
        if (has("graceMs")) {
          number("graceMs", 0);
          const grace = get("graceMs");
          if (typeof grace === "number" && grace > 31536000000)
            errors.add("Limit graceMs to 365 days");
        }
      }
      break;
    }
    case "ensureLoyalty":
    case "assignLoyalty":
    case "getLoyalty":
    case "listLoyalty":
    case "redeemLoyalty":
    case "auditLoyalty":
    case "reviewLoyalty":
    case "resolveLoyaltyReview": {
      if (version && Bun.semver.satisfies(version, "<0.40.1-beta.73"))
        errors.add(
          "Upgrade to Commerce beta.73 and migrate legacy loyalty balances",
        );
      if (get("$self") !== unknown || call.isArray?.("$self"))
        errors.add("Use scoped options after db");
      stringValue(get("ownerKey"), "ownerKey", 160);
      if (api === "auditLoyalty" || api === "reviewLoyalty") {
        limitTo(get("limit"), 50);
        break;
      }
      text("currency");
      const currency = get("currency");
      if (typeof currency === "string" && !/^[A-Z]{3}$/.test(currency))
        errors.add("Use an uppercase three-letter currency");
      if (api === "listLoyalty") {
        limitTo(get("limit"), 100);
        break;
      }
      stringValue(get("customerId"), "customerId", 200);
      if (api === "ensureLoyalty" || api === "assignLoyalty") {
        stringValue(get("referralCode"), "referralCode", 20);
        if (api === "assignLoyalty") {
          stringValue(get("legacyEmail"), "legacyEmail", 320);
          giftCents("expectedPoints", 0);
          if (supplied("referredBy"))
            errors.add("Retire legacy referrals on migration");
        } else if (supplied("referredBy")) {
          const own = get("referralCode"),
            ref = get("referredBy");
          stringValue(ref, "referredBy", 20);
          if (
            typeof own === "string" &&
            typeof ref === "string" &&
            own.trim().toUpperCase() === ref.trim().toUpperCase()
          )
            errors.add("Reject self-referral");
        }
      }
      if (api === "redeemLoyalty") {
        giftCents("points");
        giftCents("creditCents");
        stable(get("idempotencyKey"), "idempotencyKey");
      }
      if (api === "resolveLoyaltyReview") {
        text("reviewId");
        stringValue(get("operatorId"), "operatorId", 160);
        number("expectedShortfall");
        const value = get("resolution");
        if (value === unknown) pending.add("resolution");
        else if (value !== "recover" && value !== "waive")
          errors.add("Choose recover or waive after operator review");
      }
      break;
    }
    case "issueGiftCard":
    case "assignGiftCard":
    case "getGiftCard":
    case "redeemGiftCard":
    case "auditGiftCards": {
      giftVersion();
      if (get("$self") !== unknown || call.isArray?.("$self"))
        errors.add("Use a scoped options object after db");
      text("ownerKey");
      if (api === "auditGiftCards") {
        limit("limit");
        const n = get("limit");
        if (typeof n === "number" && n > 50)
          errors.add("Limit gift card pages to 50");
        break;
      }
      giftCode("code");
      text("currency");
      const currency = get("currency");
      if (typeof currency === "string" && !/^[A-Z]{3}$/.test(currency))
        errors.add("Use an uppercase three-letter currency");
      if (api === "issueGiftCard") giftCents("cents");
      if (api === "assignGiftCard") giftCents("expectedBalanceCents", 0);
      if (api === "redeemGiftCard") {
        giftCents("amountCents");
        stable(get("idempotencyKey"), "idempotencyKey");
      }
      break;
    }
    case "createStorefrontAftercareEvidenceService":
      required("db");
      callback("inspectAttachment");
      callback("removeAttachment");
      callback("submitEvidence");
      callback("reconcileEvidence", true);
      limit("deadlineWindowMs");
      if (
        flag("evidenceEnabled") === true &&
        flag("deadlinesEnabled") !== true &&
        prod
      )
        warnings.add(
          "Enable evidence deadline monitoring or run an independent alert service",
        );
      break;
    case "createStorefrontAftercareEvidenceService.queueEvidence":
      text("ownerKey");
      text("caseId");
      stable(get("idempotencyKey"), "idempotencyKey");
      if (
        receiver("evidenceEnabled") === false ||
        receiver("evidenceEnabled") === absent
      )
        errors.add("Enable evidence processing before queueing evidence");
      required("submit");
      flag("submit");
      required("attachmentIds");
      required("evidence");
      break;
    case "createStorefrontAftercareService.auditDisputes":
    case "createStorefrontAftercareService.reviewDispute": {
      if (version && Bun.semver.satisfies(version, "<0.40.1-beta.76"))
        errors.add(
          "Upgrade Commerce to beta.76 and migrate the dispute snapshot",
        );
      if (receiver("enabled") === false || receiver("enabled") === absent)
        errors.add("Enable aftercare before reviewing disputes");
      text("ownerKey");
      if (call.method === "auditDisputes") {
        limitTo(get("limit"), 50);
        break;
      }
      text("caseId");
      stringValue(get("operatorId"), "operatorId", 200);
      if (receiver("readDispute") === absent)
        errors.add(
          "Configure readDispute on the original installation for fresh settlement decisions",
        );
      number("expectedAmountCents");
      number("netLossCents", 0);
      const expected = get("expectedAmountCents"),
        loss = get("netLossCents"),
        status = get("expectedStatus");
      if (status === unknown) pending.add("expectedStatus");
      else if (
        typeof status !== "string" ||
        ![
          "won",
          "lost",
          "prevented",
          "warning_closed",
          "needs_response",
          "under_review",
          "warning_needs_response",
          "warning_under_review",
        ].includes(status)
      )
        errors.add("Set expectedStatus to the verified dispute outcome");
      if (
        typeof loss === "number" &&
        ((typeof expected === "number" && loss > expected) ||
          (status !== unknown && status !== "lost" && loss !== 0))
      )
        errors.add(
          "Use zero netLossCents except for a loss up to the disputed amount",
        );
      if (supplied("withdrawPendingRefundId")) text("withdrawPendingRefundId");
      break;
    }
    case "createStorefrontAftercareService":
      callback("readDispute", true);
      required("db");
      flag("enabled");
      callback("notify");
      callback("readExchangePayment", true);
      break;
    case "createStorefrontAftercareService.openCustomerCase":
    case "createStorefrontAftercareService.assignReturn":
    case "createStorefrontAftercareService.cancelReturn":
    case "createStorefrontAftercareService.approveExchange":
    case "createStorefrontAftercareService.cancelExchange":
    case "createStorefrontAftercareService.completeExchange":
    case "createStorefrontAftercareService.inspectReturn":
    case "createStorefrontAftercareService.auditReturns": {
      if (version && Bun.semver.satisfies(version, "<0.40.1-beta.75"))
        errors.add(
          "Upgrade Commerce to beta.75 and assign legacy return units",
        );
      if (receiver("enabled") === false || receiver("enabled") === absent)
        errors.add("Enable aftercare before using cases");
      text("ownerKey");
      if (call.method === "auditReturns") {
        limitTo(get("limit"), 50);
        limit("staleAfterMs");
        break;
      }
      if (call.method === "openCustomerCase") {
        text("checkoutIntentId");
        text("subject");
        text("reason");
        secret("accessToken");
        stable(get("idempotencyKey"), "idempotencyKey");
        const kind = get("kind");
        if (kind === unknown) {
          pending.add("kind");
          break;
        }
        if (kind === "support") {
          if (supplied("lines"))
            errors.add("Remove merchandise lines from support cases");
          break;
        }
        if (kind !== "return" && kind !== "exchange")
          errors.add("Choose a valid customer case kind");
      } else {
        text("caseId");
        stringValue(get("operatorId"), "operatorId", 160);
      }
      if (call.method === "completeExchange") {
        stringValue(get("replacementReference"), "replacementReference", 160);
        if (supplied("paymentId")) {
          stringValue(get("paymentId"), "paymentId", 160);
          if (receiver("readExchangePayment") === absent)
            errors.add(
              "Configure readExchangePayment to verify the upgrade against the case and original installation",
            );
        }
        break;
      }
      if (call.method === "approveExchange") {
        required("storefront");
        lines("lines");
        break;
      }
      if (call.method === "cancelExchange" || call.method === "cancelReturn")
        break;
      const items = call.members?.("lines", "list");
      if (!items) {
        if (get("lines") === unknown && !call.objectLiteral?.("lines"))
          pending.add("lines");
        else errors.add("Supply claimed lines");
        break;
      }
      if (!items.length || items.length > 100)
        errors.add("Supply 1 to 100 claimed lines");
      const indexes = new Set<number>();
      for (const item of items) {
        const index = item.literal("lineIndex");
        if (index === unknown) pending.add("lineIndex");
        else if (
          typeof index !== "number" ||
          !Number.isSafeInteger(index) ||
          index < 0 ||
          index >= 100 ||
          indexes.has(index)
        )
          errors.add("Use a distinct zero-based lineIndex per line");
        else indexes.add(index);
        if (call.method === "inspectReturn") {
          const decision = item.literal("restock");
          if (decision === unknown) pending.add("restock");
          else if (typeof decision !== "boolean")
            errors.add(
              "Record an explicit restock decision for each inspected line",
            );
        } else {
          const quantity = item.literal("quantity");
          if (quantity === unknown) pending.add("quantity");
          else if (
            typeof quantity !== "number" ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 1000
          )
            errors.add("Claim a positive integer quantity up to 1000");
        }
      }
      break;
    }
    case "createStorefrontOrderService":
      required("db");
      callback("refundPayment");
      callback("refundPaymentAmount", true);
      flag("actionsEnabled");
      break;
    case "createStorefrontOrderService.requestRefund":
      for (const field of [
        "ownerKey",
        "caseId",
        "orderId",
        "requestedBy",
        "reason",
      ])
        text(field);
      stable(get("idempotencyKey"), "idempotencyKey");
      if (
        receiver("actionsEnabled") === false ||
        receiver("actionsEnabled") === absent
      )
        errors.add("Enable order actions before requesting refunds");
      if (supplied("amountCents")) {
        giftVersion();
        giftCents("amountCents");
        if (receiver("refundPaymentAmount") === absent)
          warnings.add(
            "Provide refundPaymentAmount for partial provider refunds",
          );
      }
      break;
    case "discountAmountCents":
    case "isDiscountValid": {
      const amount = get("amountOff"),
        percent = get("percentOff");
      const percentage =
        amount === null &&
        typeof percent === "number" &&
        Number.isSafeInteger(percent) &&
        percent > 0 &&
        percent <= 100;
      const fixed =
        percent === null &&
        typeof amount === "number" &&
        Number.isSafeInteger(amount) &&
        amount > 0;
      if (amount === unknown || percent === unknown)
        pending.add("discount benefit");
      else if (!percentage && !fixed)
        errors.add(
          "Set one positive integer benefit, percentOff up to 100 or amountOff in minor units, and set the other to null",
        );
      if (api === "discountAmountCents") {
        const cents = arg(1);
        if (cents === unknown) pending.add("subtotalCents");
        else if (
          typeof cents !== "number" ||
          !Number.isSafeInteger(cents) ||
          cents < 0
        )
          errors.add("Use a nonnegative integer subtotalCents");
      } else {
        const max = get("maxUses"),
          used = get("usedCount");
        if (max !== null && max !== unknown) number("maxUses");
        number("usedCount", 0);
        if (typeof max === "number" && typeof used === "number" && used >= max)
          warnings.add("Discount capacity is exhausted");
        const expiry = get("expiresAt"),
          time = arg(1);
        if (
          typeof expiry === "number" &&
          typeof time === "number" &&
          time >= expiry
        )
          warnings.add("Discount expired at the supplied time");
      }
      break;
    }
    case "createStorefrontCheckout":
    case "createStorefrontPaymentService.checkout":
      if (api === "createStorefrontCheckout") {
        lines("input");
      } else {
        text("ownerKey");
        text("installationId");
        text("orderAccessToken");
        lines("lines");
        if (receiver("enabled") === false || receiver("enabled") === absent)
          errors.add("Enable storefront payments before checkout");
      }
      required("storefront");
      if (supplied("loyalty") || supplied("reward"))
        errors.add(
          "Keep loyalty outside the cart and pass verified rewards separately to the payment service",
        );
      if (supplied("giftCards")) errors.add("Use one giftCard per checkout");
      if (supplied("giftCard")) {
        giftVersion();
        if (api === "createStorefrontCheckout")
          errors.add(
            "Reserve gift cards with createStorefrontPaymentService.checkout",
          );
        if (object("giftCard")) {
          giftCode("giftCard.code");
          if (has("giftCard.limitCents")) giftCents("giftCard.limitCents");
        }
        const owner = get("ownerKey"),
          catalog = get("storefront.catalog.ownerKey");
        if (
          typeof owner === "string" &&
          catalog !== unknown &&
          catalog !== owner
        )
          errors.add("Use the gift card merchant as catalog owner");
      }
      discountCheckout();
      countedStock(api === "createStorefrontCheckout" ? "input" : "lines");
      stable(get("idempotencyKey"), "idempotencyKey");
      endpoint("successUrl");
      endpoint("cancelUrl");
      if (
        api === "createStorefrontCheckout" &&
        !errors.size &&
        !warnings.size &&
        !pending.size
      )
        return;
      break;
    case "createStorefrontPaymentService": {
      if (prod && version && Bun.semver.satisfies(version, "<0.40.1-beta.67"))
        warnings.add(
          "Upgrade Commerce to 0.40.1-beta.67 or later to preserve paid status on late deliveries",
        );
      required("db");
      callback("paymentFor");
      gate("credentialAvailable");
      flag("enabled");
      const inspection = flag("webhookInspectionEnabled"),
        management = flag("webhookManagementEnabled"),
        reconcile = flag("webhookReconciliationEnabled");
      if (reconcile === true && (inspection === absent || inspection === false))
        errors.add("Enable webhook inspection before reconciliation");
      callback(
        "webhookEndpointFor",
        ![inspection, management, reconcile].includes(true),
      );
      gate("verifyWebhookSigningSecret", true);
      callback("storeWebhookSigningSecret", true);
      if (management === true && !has("storeWebhookSigningSecret"))
        warnings.add(
          "Provide storeWebhookSigningSecret before registering endpoints",
        );
      limit("inventoryHoldMs");
      const hold = get("inventoryHoldMs");
      if (typeof hold === "number" && hold > 86_400_000)
        errors.add("Limit inventoryHoldMs to 86400000 milliseconds");
      if (
        has("inventoryHoldMs") &&
        version &&
        Bun.semver.satisfies(version, "<0.40.1-beta.70")
      )
        errors.add(
          "Migrate the reservation table and upgrade Commerce for inventoryHoldMs",
        );
      limit("webhookReconciliationIntervalMs");
      limit("webhookReconciliationLeaseMs");
      break;
    }
    case "createStorefrontPaymentService.processWebhook":
      text("ownerKey");
      text("installationId");
      raw("payload");
      text("signature");
      break;
    case "createStorefrontPaymentService.runWebhookConnectionReconciliationCycle":
      stringValue(arg(0), "workerId");
      for (const key of [
        "webhookInspectionEnabled",
        "webhookReconciliationEnabled",
      ]) {
        const v = receiver(key);
        if (v === absent || v === false)
          errors.add("Enable " + key + " before running reconciliation");
        else if (v === unknown) pending.add(key);
      }
      break;
    case "createStripePayment": {
      if (prod && version && Bun.semver.satisfies(version, "<0.25.1-beta.17"))
        warnings.add(
          "Upgrade Commerce Stripe to 0.25.1-beta.17 or later before fulfilling delayed payments",
        );
      callback("onWebhookSecretVerified", true);
      testKey("secretKey");
      if (
        prod &&
        (typeof get("secretKey") === "string" ||
          typeof get("webhookSecret") === "string" ||
          call
            .members?.("webhookSecrets", "list")
            ?.some((row) => typeof row.literal("$self") === "string"))
      )
        warnings.add("Load Stripe credentials outside source");
      if (!errors.size && !warnings.size && !pending.size) return;
      break;
    }
    case "createStripePayment.createCheckout": {
      stable(get("idempotencyKey"), "idempotencyKey", true);
      lines("lineItems");
      const mode = get("uiMode");
      if (mode === "hosted") {
        endpoint("successUrl");
        endpoint("cancelUrl");
      } else if (mode === "embedded" || mode === "elements")
        endpoint("returnUrl");
      else if (mode === unknown) pending.add("uiMode");
      else errors.add("Choose hosted, embedded or elements checkout");
      break;
    }
    case "createStripePayment.refundBySession": {
      stringValue(arg(0), "sessionId");
      stable(arg(1), "refund idempotencyKey");
      const amount = arg(2);
      if (
        amount !== absent &&
        amount !== unknown &&
        (typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount < 1)
      )
        errors.add("Use positive integer refund cents");
      break;
    }
    case "createStripeWebhookEndpointManager":
      secret("secretKey");
      testKey("secretKey");
      break;
    case "createStripeWebhookEndpointManager.create":
    case "createStripeWebhookEndpointManager.update": {
      if (call.method === "create" || has("url")) endpoint("url");
      if (call.method === "create" || has("enabledEvents")) {
        const items = call.members?.("enabledEvents", "list");
        if (!items && get("enabledEvents") === unknown)
          pending.add("enabledEvents");
        else if (!items?.length) errors.add("Subscribe to webhook events");
      }
      break;
    }
    case "verifyStripeWebhookSigningSecret":
      secret("$self", "webhook signing secret");
      break;
    case "createSquareTerminal":
    case "createSquareOAuth": {
      square();
      if (api === "createSquareOAuth") {
        text("applicationId");
        secret("applicationSecret");
        break;
      }
      if (call.callback?.("accessToken") !== true) secret("accessToken");
      if (has("webhookSignatureKey")) secret("webhookSignatureKey");
      if (has("webhookUrl")) {
        endpoint("webhookUrl");
        if (!has("webhookSignatureKey"))
          errors.add("Configure the Square webhookSignatureKey");
      }
      break;
    }
    case "createSquareTerminal.startCheckout":
      text("deviceId");
      number("amountCents");
      stable(get("idempotencyKey"), "idempotencyKey");
      break;
    case "refreshingAccessToken":
      storeMethods("oauth", ["refresh"]);
      secret("refreshToken");
      limit("renewAfterMs");
      callback("now", true);
      break;
    case "createCheckoutHandoffTool":
      endpoint("origin");
      callback("issue");
      break;
    case "createPurchaseStatusTool":
      callback("read");
      break;
    case "createBillingManagementTool":
      endpoint("$self", "billing management URL", true);
      break;
    case "createBillingReportTools":
      callback("status");
      callback("receipts");
      callback("usage");
      callback("now", true);
      break;
    default:
      return;
  }
  return finish();
}
