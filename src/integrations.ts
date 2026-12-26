import { calls, inspectOperation } from "./integrationCalls.js";
import { checkPackage, inspectClient } from "./packageChecks.js";
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

type Inputs = {
  positional?: boolean;
  operation?: (typeof calls)[number][2];
  healthNames?: string[];

  text?: string[];
  objects?: string[];
  callbacks?: string[];
  optionalCallbacks?: string[];
  arrays?: string[];
  limits?: string[];
  flags?: string[];
  choices?: Record<string, string[]>;
};

const oauth = { text: ["clientId", "clientSecret"] };
const environment = ["production", "sandbox"];
const webhook = { text: ["id", "url"] };
const calendar = { text: ["accessToken"], optionalCallbacks: ["fetch"] };
const bridge = {
  text: ["server", "token"],
};
const feed = { optionalCallbacks: ["fetch"] };
const bounded = {
  optionalCallbacks: ["fetch"],
  limits: ["timeoutMs", "maxItems", "maxPages"],
};

// Each entry describes the options accepted at a specific public import.
// Limits apply when present. Choices require an explicit selection.
const contracts: [string, string, Inputs][] = [
  ["absolute/client", "createApiClient", { optionalCallbacks: ["fetch"] }],
  ["absolute", "createApiClient", { optionalCallbacks: ["fetch"] }],
  ["admin", "authorizeSiteAdmin", { positional: true }],
  ["analytics", "quantile", { positional: true }],
  [
    "attribution",
    "createAttributionStore",
    { limits: ["maxAgeMs"], optionalCallbacks: ["now"] },
  ],
  ["blog", "defineAuthor", { text: ["id", "name"] }],
  ["collectibles", "chooseWeightedEdition", { positional: true }],
  ["commerce-barcodes-bwip", "renderBarcodeSvg", { text: ["value"] }],
  ["commerce-programs", "allocateFixedKitPrice", { positional: true }],
  ["commerce-stores", "calculateStoreEarningsCents", {}],
  ["dbml", "groupByPrefix", { positional: true }],
  ["devices", "installDeviceAdapter", {}],
  ["e2ee-webcrypto", "generateWebCryptoRecipientKeyPair", { positional: true }],
  ["enrich", "findEmail", { text: ["domain"] }],
  ["hotkeys", "createHotkeyRegistry", { positional: true }],
  ["machines-bridge", "connectBridge", bridge],
  ["marketplace", "assertIdempotencyKey", { positional: true }],
  ["rapier3d", "reserveMemory", { positional: true }],
  ["rendering", "createCoalescedInvalidation", { callbacks: ["invalidate"] }],
  ["reports", "toCsv", { positional: true }],
  ["svg-parts", "parseSvg", { positional: true }],
  ["theme", "resolveTheme", { positional: true }],
  ["theme/react", "resolveTheme", { positional: true }],
  ["theme", "createThemeStore", {}],
  ["theme/react", "createThemeStore", {}],
  ["vue-composables", "useOffsetPagination", {}],
  ["vulnerabilities-epss", "batchEpssCves", { positional: true }],
  [
    "vulnerabilities-kev",
    "normalizeKevCatalog",
    { text: ["title", "catalogVersion"] },
  ],
  ["vulnerabilities-osv", "normalizeOsvAdvisory", { text: ["id"] }],
  [
    "vulnerabilities-report",
    "createVulnerabilitySecurityReport",
    {
      text: [
        "title",
        "scope",
        "reportId",
        "preparedBy",
        "preparedFor",
        "source.name",
      ],
    },
  ],

  [
    "search/web",
    "readWebpage",
    {
      text: ["url"],
      optionalCallbacks: ["readDocument", "render", "fetchResource"],
      limits: ["maxChars"],
    },
  ],
  [
    "search/web",
    "mapWebsite",
    {
      text: ["url"],
      optionalCallbacks: ["render", "fetchResource"],
      limits: ["maxUrls"],
    },
  ],
  [
    "search/web",
    "createWebsiteReaderClient",
    {
      text: ["endpoint"],
      limits: ["timeoutMs"],
      optionalCallbacks: ["fetch", "fallback"],
    },
  ],
  [
    "search/web",
    "createWebpageReaderClient",
    {
      text: ["endpoint"],
      limits: ["timeoutMs"],
      optionalCallbacks: ["fetch", "fallback"],
    },
  ],
  [
    "search/web",
    "createRobotsPolicy",
    { text: ["userAgent"], optionalCallbacks: ["fetchResource", "now"] },
  ],
  [
    "search/web/playwright",
    "createPlaywrightWebRenderer",
    { optionalCallbacks: ["fetchResource"] },
  ],
  ["product-analytics", "defineTrackingCatalog", {}],
  [
    "vulnerabilities-witness/postgres",
    "createPostgresEvidenceWitnessStore",
    {},
  ],
  ["vulnerabilities-witness", "createMemoryEvidenceWitnessStore", {}],
  ["hotkeys", "listenForHotkeys", {}],
  [
    "enrich/health",
    "createEnrichHealthChecks",
    {
      healthNames: ["enrich_dns", "enrich_smtp", "enrich_verifier"],
      limits: ["windowMs", "failAfter"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "job-sources",
    "validateJobBoard",
    {
      text: ["board"],
      choices: { provider: ["greenhouse", "lever", "ashby"] },
    },
  ],
  [
    "job-sources",
    "jobBoardKey",
    {
      text: ["board"],
      choices: { provider: ["greenhouse", "lever", "ashby"] },
    },
  ],
  [
    "quickbooks",
    "billPayload",
    {
      text: ["vendorId", "documentNumber", "date"],
      choices: { currency: ["USD"] },
      arrays: ["lines"],
    },
  ],
  [
    "procore",
    "deliveryLogPayload",
    { text: ["date", "contents", "trackingNumber"] },
  ],
  ["browser-session/health", "createBrowserSessionHealthChecks", {}],
  ["browser-session/playwright", "applyBrowserHumanInput", {}],
  ["browser-session/playwright", "getBrowserFocus", {}],
  ["browser-session/playwright", "maskedBrowserPreview", {}],
  ["attach", "checkAttachment", { text: ["name"] }],
  ["tour", "useTourGate", { optionalCallbacks: ["roles"] }],
  [
    "tour",
    "useTourDemo",
    {
      objects: ["controller"],
      callbacks: ["live"],
      optionalCallbacks: ["hasLive", "mode"],
    },
  ],
  ["search", "withSearchCache", {}],
  ["performance", "startPerformanceRollup", {}],
  [
    "arazzo/health",
    "createArazzoHealthChecks",
    {
      healthNames: [
        "arazzo_operations",
        "arazzo_criteria",
        "arazzo_authorization",
      ],
      limits: ["windowMs", "failAfter"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "calendar/health",
    "createCalendarHealthChecks",
    {
      healthNames: ["calendar_publish", "calendar_sync", "calendar_watch"],
      limits: ["windowMs", "failAfter"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "insights/health",
    "createInsightsHealthChecks",
    {
      healthNames: ["insights_store", "insights_activity"],
      limits: ["windowMs", "failAfter", "staleAfterMs"],
      optionalCallbacks: ["now", "expected"],
    },
  ],
  [
    "product-analytics/health",
    "createProductAnalyticsHealthChecks",
    {
      healthNames: [],
      limits: ["staleAfterMs"],
      optionalCallbacks: ["now", "expected", "lastReceivedAt", "signals"],
    },
  ],
  [
    "search/health",
    "createSearchHealthChecks",
    {
      healthNames: [
        "search_provider",
        "search_quota",
        "search_page_reads",
        "search_renderer",
        "search_reader_service",
        "search_robots",
        "search_cache",
        "search_hooks",
      ],
      limits: ["windowMs", "failAfter", "sitesToJudge"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "support/health",
    "createSupportHealthChecks",
    {
      healthNames: ["support_desk", "support_notify", "support_backlog"],
      limits: ["windowMs", "failAfter"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "vulnerabilities/health",
    "createVulnerabilityHealthChecks",
    {
      healthNames: [
        "vulnerability_feeds",
        "vulnerability_feed_store",
        "vulnerability_feed_history",
        "vulnerability_feed_freshness",
        "vulnerability_scanner",
        "vulnerability_database",
      ],
      limits: ["windowMs", "failAfter"],
      optionalCallbacks: ["now"],
    },
  ],
  [
    "analytics",
    "defineAnalyticsSchema",
    {
      text: ["name"],
      arrays: ["dimensions", "measures"],
      limits: ["maxGroups"],
    },
  ],
  [
    "arazzo",
    "createArazzoHttpActionProjection",
    { text: ["openapiUrl", "title", "version"], arrays: ["actions"] },
  ],
  ["attach/dropbox", "createDropboxSource", { text: ["appKey"] }],
  [
    "attach/google-drive",
    "createGoogleDriveSource",
    { text: ["clientId", "apiKey"] },
  ],
  [
    "attribution/reddit",
    "createRedditPixel",
    {
      text: ["id"],
      flags: ["consent"],
      limits: ["loadTimeoutMs", "conversionWaitTimeoutMs"],
    },
  ],
  [
    "attribution/google-ads",
    "createGoogleAdsTag",
    { text: ["id"], limits: ["maxAttempts", "loadTimeoutMs"] },
  ],
  ["audience", "inferPsychographics", {}],
  ["audience", "profileAffinity", {}],
  [
    "audience-audiense",
    "audienseSource",
    { ...oauth, optionalCallbacks: ["fetch", "now"] },
  ],
  [
    "audit-elysia",
    "auditElysia",
    {
      objects: ["audit"],

      optionalCallbacks: ["actor", "onAuditFailure", "redact"],
    },
  ],
  ["blog", "defineBlogSite", { text: ["baseUrl", "name", "description"] }],
  ["blog", "createBlog", { arrays: ["posts"] }],
  [
    "browser-session",
    "createBrowserSessionPool",
    {
      callbacks: ["authorize", "launch"],
      optionalCallbacks: ["now", "onClosed"],
      limits: ["lifetimeMs", "maximumSessions"],
    },
  ],
  [
    "browser-session/playwright",
    "createManagedChromiumLauncher",
    { limits: ["maximumResponseBytes"] },
  ],
  ["calendar/google", "createGoogleCalendarReader", calendar],
  ["calendar/google", "createGoogleCalendarWatchClient", calendar],
  [
    "calendar/providers",
    "createCalendarPublisher",
    { ...calendar, choices: { provider: ["google", "microsoft"] } },
  ],
  ["chat", "syncChatPage", {}],
  [
    "chat-matrix",
    "createMatrixChatAdapter",
    {
      text: ["accessToken", "connectionId", "homeserver"],
      optionalCallbacks: ["fetch"],
    },
  ],
  [
    "commerce-operations",
    "createHttpSupplierAdapter",
    { text: ["id", "baseUrl"] },
  ],
  ["commerce-operations", "createWebhookAccountingAdapter", webhook],
  ["commerce-operations", "createWebhookDeliveryAdapter", webhook],
  ["commerce-operations", "createWebhookNotificationAdapter", webhook],
  [
    "commerce-operations-promostandards",
    "createPromoStandardsAdapter",
    { text: ["id"] },
  ],
  [
    "commerce-wishes",
    "createWishesPayment",
    { text: ["privateKey", "publicKey"], optionalCallbacks: ["fetch"] },
  ],
  ["devices", "createDevicePushLifecycle", {}],
  [
    "e2ee",
    "defineE2EEProviderManifest",
    {
      text: ["id", "packageName", "version", "description"],
      choices: { costModel: ["byo", "free", "paid-paas"] },
      arrays: ["protocols", "roles", "runtimes"],
      objects: ["security"],
    },
  ],
  [
    "e2ee-mls",
    "createMlsMessagingProvider",
    {
      objects: ["authenticationService"],
      limits: ["maxPlaintextBytes"],
      optionalCallbacks: ["authorizeMembershipChange"],
    },
  ],
  [
    "e2ee-webcrypto",
    "createWebCryptoEnvelopeProvider",
    {
      callbacks: ["resolveRecipientPrivateKey"],
      limits: ["maxPlaintextBytes"],
    },
  ],
  ["esign-docusign", "docusign", { text: ["accountId", "baseUri"] }],
  ["esign-docusign", "docusignOAuth", { ...oauth, choices: { environment } }],
  [
    "esign-dropbox-sign",
    "dropboxSign",
    { text: ["clientId", "webhookApiKey"], flags: ["testMode"] },
  ],
  ["esign-dropbox-sign", "dropboxSignOAuth", oauth],
  [
    "handoff",
    "createHandoffRecorder",
    { optionalCallbacks: ["clock", "observer"] },
  ],
  [
    "hcss",
    "createHcssClient",
    { ...oauth, ...bounded, limits: [...bounded.limits, "maxResponseBytes"] },
  ],
  [
    "insights/browser",
    "createBrowserTracker",
    {
      callbacks: ["enabled", "transport"],
      limits: ["maxBatch", "flushIntervalMs"],
    },
  ],
  [
    "insights",
    "createInsights",
    { objects: ["db"], optionalCallbacks: ["now"] },
  ],
  [
    "job-sources",
    "createJobSource",
    {
      callbacks: ["fetch"],
      limits: ["maxPages", "maxJobs", "maxResponseBytes", "timeoutMs"],
    },
  ],
  [
    "key-transparency",
    "createKeyTransparencyClient",
    { objects: ["provider", "store"] },
  ],
  [
    "key-transparency-memory",
    "createMemoryKeyTransparencyProvider",
    { text: ["logId"], callbacks: ["verifyUpdateAuthorization"] },
  ],
  ["machines-bridge", "runBridge", bridge],
  ["machines-bridge", "runBridgeHttpPoll", bridge],
  ["partnership", "createCandidateLedger", {}],
  [
    "performance",
    "createRouteTimingCollector",
    { limits: ["windowMs", "flushMs", "maxTrackedRoutes"] },
  ],
  [
    "performance/client",
    "startResourceTiming",
    {
      text: ["endpoint"],
      optionalCallbacks: ["transport", "onTransportError"],
      limits: ["maxBatch", "flushMs"],
    },
  ],
  [
    "procore",
    "createProcoreClient",
    {
      ...bounded,
      callbacks: ["accessToken"],
      choices: { environment },
      limits: [...bounded.limits, "maxBytes"],
    },
  ],
  [
    "product-analytics/client",
    "startProductAnalytics",
    { text: ["identity", "endpoint"], callbacks: ["getArea"] },
  ],
  [
    "product-analytics/client",
    "startWorkflowTracking",
    { text: ["endpoint"], callbacks: ["resolveWorkflow"] },
  ],
  [
    "quickbooks",
    "createQuickBooksClient",
    {
      text: ["realmId"],
      callbacks: ["accessToken"],
      optionalCallbacks: ["fetch"],
      choices: { environment },
    },
  ],
  ["scoped-state", "scopedState", {}],
  [
    "search/brave",
    "createBraveSearch",
    {
      text: ["apiKey"],
      optionalCallbacks: ["fetch", "now", "observe"],
      limits: ["timeoutMs"],
    },
  ],
  [
    "support",
    "createSupportDesk",
    { objects: ["db"], optionalCallbacks: ["onChange"] },
  ],
  ["tour", "useTourChecklist", { text: ["id"], callbacks: ["items"] }],
  [
    "tour",
    "useTourHotspots",
    { callbacks: ["hotspots"], optionalCallbacks: ["enabled"] },
  ],
  [
    "tour",
    "useSpotlight",
    {
      objects: ["controller"],
      callbacks: ["steps", "onClose"],
      optionalCallbacks: ["theme", "onEvent", "tutorialSlug", "ready"],
    },
  ],
  [
    "vulnerabilities",
    "createVulnerabilityEvidence",
    { objects: ["asset", "scan"] },
  ],
  ["vulnerabilities-epss", "createEpssAdapter", { ...feed, arrays: ["cves"] }],
  ["vulnerabilities-kev", "createKevAdapter", feed],
  ["vulnerabilities-osv", "createOsvAdapter", { ...feed, arrays: ["queries"] }],
  [
    "vulnerabilities-ubuntu",
    "createUbuntuAdapter",
    { ...feed, arrays: ["components"] },
  ],
  [
    "vulnerabilities-witness",
    "createEvidenceWitnessHttpHandler",
    {
      callbacks: ["authenticate"],
      objects: ["service"],
      optionalCallbacks: ["maintenance"],
    },
  ],
  [
    "vulnerabilities-witness",
    "createEvidenceWitnessService",
    {
      text: ["origin"],
      objects: ["store", "signingState"],
      callbacks: ["loadSigningState", "storeSigningState"],
      optionalCallbacks: ["loadBackupVerification"],
    },
  ],
];

for (const [path, name, operation] of calls)
  contracts.push([path, name, { operation }]);
const definitions = new Map<string, Map<string, Inputs>>();
const imports = new Map<string, Map<string, string[]>>();
for (const [path, api, inputs] of contracts) {
  const from = "@absolutejs/" + path;
  const pkg = "@absolutejs/" + path.split("/")[0];
  if (!definitions.has(from)) definitions.set(from, new Map());
  definitions.get(from)!.set(api, inputs);
  if (!imports.has(pkg)) imports.set(pkg, new Map());
  imports.get(pkg)!.set(from, [...definitions.get(from)!.keys()]);
}
export function integrationApis(pkg: string) {
  return [...(imports.get(pkg) ?? [])];
}

export function inspectIntegration(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
) {
  if (call.method)
    return inspectClient(
      call,
      factoryReview(call, loc, pkg, production, "inputs"),
    );
  const inputs = definitions.get(call.from)?.get(call.name);
  if (!inputs) return;
  const review = factoryReview(call, loc, pkg, production, "inputs");
  if (inputs.operation) return inspectOperation(inputs.operation, call, review);
  const {
    api,
    errors,
    warnings,
    pending,
    prod,
    object,
    get,
    text,
    limit,
    callback,
    finish,
  } = review;
  function choice(key: string, values: string[]) {
    const value = get(key);
    if (
      value === unknown &&
      !call.objectLiteral?.(key) &&
      !call.isArray?.(key) &&
      call.callback?.(key) !== true
    )
      pending.add(key);
    else if (typeof value !== "string" || !values.includes(value))
      errors.add("Choose a supported " + key);
  }
  function token() {
    if (call.callback?.("accessToken") !== true) text("accessToken");
  }
  function argumentObject(index: number, name: string) {
    const value = call.argumentLiteral?.(index);
    if (value !== unknown) errors.add("Supply " + name);
    else pending.add(name);
  }

  if (api === "createDevicePushLifecycle") {
    const allowed = call.argumentCallback?.(0);
    if (allowed === unknown) pending.add("permission callback");
    else if (!allowed) errors.add("Supply the permission callback");
    return finish();
  }
  if (
    call.name === "defineTrackingCatalog" &&
    pkg === "@absolutejs/product-analytics"
  ) {
    checkPackage(pkg, call, review);
    return finish();
  }
  if (!inputs.positional && call.invalidOptions)
    errors.add("Supply an options object");
  if (
    pkg === "@absolutejs/esign-docusign" ||
    pkg === "@absolutejs/esign-dropbox-sign"
  ) {
    callback("fetch", true);
    limit("timeoutMs");
  }
  for (const key of inputs.text ?? []) text(key);
  for (const key of inputs.objects ?? []) object(key);
  for (const key of inputs.callbacks ?? []) callback(key);
  for (const key of inputs.optionalCallbacks ?? []) callback(key, true);
  for (const key of inputs.limits ?? []) limit(key);
  for (const key of inputs.arrays ?? []) {
    if (call.isArray?.(key)) continue;
    if (
      get(key) === unknown &&
      !call.objectLiteral?.(key) &&
      call.callback?.(key) !== true
    )
      pending.add(key);
    else errors.add("Supply an array for " + key);
  }
  for (const key of inputs.flags ?? []) {
    const value = get(key);
    if (
      value === unknown &&
      !call.objectLiteral?.(key) &&
      !call.isArray?.(key) &&
      call.callback?.(key) !== true
    )
      pending.add(key);
    else if (typeof value !== "boolean")
      errors.add("Supply a boolean for " + key);
  }
  for (const [key, values] of Object.entries(inputs.choices ?? {})) {
    choice(key, values);
  }
  switch (api) {
    case "defineAnalyticsSchema":
      limit("minimumCohortSize", 2);
      for (const key of ["dimensions", "measures"]) {
        if (!call.isArray?.(key)) continue;
        const entries = call.members?.(key, "list");
        if (!entries) pending.add(key);
        const seen = new Set<string>();
        for (const item of entries ?? []) {
          const value = item.literal("$self");
          if (value === unknown) {
            pending.add(key);
            continue;
          }
          if (typeof value !== "string" || seen.has(value))
            errors.add("Use distinct strings for " + key);
          else {
            seen.add(value);
            if (
              key === "dimensions" &&
              /(^|[_.-])(email|ip|name|phone|prompt|secret|token|user)([_.-]|$)/i.test(
                value,
              )
            )
              errors.add("Remove sensitive analytics dimensions");
          }
        }
      }
      break;
    case "runBridge":
    case "runBridgeHttpPoll":
      if (get("transport") !== absent)
        choice("transport", ["socket", "http-poll"]);
      break;
    case "defineE2EEProviderManifest":
      if (get("contract") === unknown) pending.add("contract");
      else if (get("contract") !== 1)
        errors.add("Use provider manifest contract 1");
      break;
    case "inferPsychographics":
    case "profileAffinity":
      object("$self");
      for (const name of api === "profileAffinity"
        ? ["generateObject", "embed"]
        : ["generateObject"]) {
        const fn = call.argumentField?.(1, name)?.callback;
        if (fn === unknown) pending.add(name);
        else if (fn !== true) errors.add("Supply context." + name);
      }
      break;
    case "createBlog":
      if (object("site"))
        for (const key of ["name", "baseUrl", "description"])
          text("site." + key);
      break;
    case "createGoogleAdsTag":
      if (object("consent"))
        for (const key of [
          "adPersonalization",
          "adStorage",
          "adUserData",
          "analyticsStorage",
        ])
          choice("consent." + key, ["denied", "granted"]);
      break;
    case "createMatrixChatAdapter": {
      const origin = get("homeserver");
      if (typeof origin === "string") {
        const url = URL.parse(origin);
        if (
          !url ||
          url.protocol !== "https:" ||
          url.username ||
          url.password ||
          url.pathname !== "/" ||
          url.search ||
          url.hash
        )
          errors.add(
            "Use an HTTPS homeserver origin without user information, a path, query or fragment",
          );
      }
      break;
    }
    case "syncChatPage":
      object("$self");
      argumentObject(1, "checkpoint store");
      for (const method of ["commit", "getCheckpoint"]) {
        const field = call.argumentField?.(1, method);
        if (field && field.callback !== unknown && field.callback !== true)
          errors.add("Supply store." + method);
      }
      break;
    case "createPromoStandardsAdapter":
      if (object("credentials")) {
        text("credentials.accountId");
        text("credentials.password");
      }
      if (object("transport")) {
        text("transport.inventoryEndpoint");
        text("transport.purchaseOrderEndpoint");
      }
      break;
    case "createMlsMessagingProvider":
      if (object("stateProtection")) {
        callback("stateProtection.open");
        callback("stateProtection.seal");
      }
      break;
    case "createWebCryptoEnvelopeProvider":
      if (prod && get("allowExtractablePrivateKeys") === true)
        warnings.add("Review production private key export permissions");
      break;
    case "createMemoryKeyTransparencyProvider":
      if (prod)
        warnings.add("Use a persistent provider for production history");
      break;
    case "createKeyTransparencyClient":
      limit("clockSkewMs", 0);
      break;
    case "docusign": {
      token();
      const valid = call.stringList?.("hmacSecrets");
      if (valid === unknown) pending.add("hmacSecrets");
      else if (valid !== true) errors.add("Supply a nonblank webhook secret");
      break;
    }
    case "dropboxSign":
      if (get("apiKey") === absent) token();
      else text("apiKey");
      if (prod && get("testMode") === true)
        warnings.add("Confirm test mode before sending signature requests");
      break;
    case "createHandoffRecorder":
      if (get("store") !== absent) object("store");
      if (prod && get("store") === absent && get("observer") === absent)
        warnings.add("Verify where handoff evidence is retained");
      break;
    case "createCandidateLedger":
      if (object("$self"))
        for (const key of [
          "listEntries",
          "saveEntry",
          "findShared",
          "saveShared",
        ])
          callback(key);
      argumentObject(1, "ledger policy");
      for (const key of [
        "identityRulesVersion",
        "fitRulesVersion",
        "memoryDays",
        "blockedRetryHours",
        "staleBudget",
      ]) {
        const value = call.argumentLiteral?.(1, key);
        if (
          value !== unknown &&
          (typeof value !== "number" || !Number.isFinite(value) || value < 0)
        )
          errors.add("Check policy." + key);
      }
      break;
    case "scopedState": {
      const entries = call.members?.("$self", "registry");
      if (!entries) {
        if (get("$self") === absent) errors.add("Supply a state definition");
        else pending.add("state definitions");
      }
      for (const entry of entries ?? []) {
        if (
          entry.literal("$self") !== unknown ||
          entry.literal("value") === absent
        )
          errors.add("Supply an initial value for each state field");
        if (!entry.object("$self")) pending.add("state values");
        const preserve = entry.literal("preserve");
        if (preserve === unknown) pending.add("preserve");
        if (
          preserve !== absent &&
          preserve !== unknown &&
          typeof preserve !== "boolean"
        )
          errors.add("Use a boolean preserve flag");
      }
      break;
    }
    case "createEpssAdapter": {
      const items = call.members?.("cves", "list");
      if (!items) pending.add("CVE identifiers");
      else if (!items.length) errors.add("Provide at least one CVE identifier");
      for (const item of items ?? []) {
        const v = item.literal("$self");
        if (v === unknown) pending.add("CVE identifier");
        else if (typeof v !== "string" || !/^CVE-\d{4}-\d{4,}$/i.test(v.trim()))
          errors.add("Use CVE-YYYY-NNNN identifiers");
      }
      if (get("date") !== absent) {
        const date = get("date");
        if (date === unknown) pending.add("date");
        else if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
          errors.add("Use YYYY-MM-DD for the EPSS date");
      }
      if (get("url") !== absent) text("url");
      break;
    }
    case "createKevAdapter":
      if (get("url") !== absent) text("url");
      break;
    case "createOsvAdapter": {
      const items = call.members?.("queries", "list");
      if (!items) pending.add("OSV queries");
      else if (!items.length) errors.add("Provide at least one OSV query");
      for (const query of items ?? []) {
        const keys = ["commit", "package.purl", "package.name"].map((k) =>
          query.literal(k),
        );
        if (keys.includes(unknown)) pending.add("OSV query");
        else if (!keys.some((k) => typeof k === "string" && k.trim()))
          errors.add("Identify an OSV package or commit");
      }
      if (get("apiUrl") !== absent) text("apiUrl");
      if (get("retry") !== absent && object("retry")) {
        limit("retry.attempts");
        limit("retry.backoffMs", 0);
      }
      break;
    }
  }
  checkPackage(pkg, call, review, inputs.healthNames);
  return finish();
}
