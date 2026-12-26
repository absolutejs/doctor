import * as inputs from "./integrationInputs.js";
import * as options from "./integrationOptions.js";
import {
  operationMethods,
  inspectOperationMethod,
  serviceMethodNames,
} from "./integrationCalls.js";
import { browserSession } from "./browserSession.js";
import { hcss, jobSources, quickbooks, procore } from "./businessClients.js";
import {
  commerceOperations,
  commerceWishes,
  audiense,
  auditElysia,
  attach,
  calendar,
  arazzo,
} from "./serviceOptions.js";
import { insights, performance, productAnalytics } from "./trackingOptions.js";
import { search } from "./searchOptions.js";
import { vulnerabilities, ubuntu, witness } from "./vulnerabilityOptions.js";
import type { factoryReview } from "./factoryReview.js";
import { absent, unknown, type ImportedCall } from "./source.js";

type Review = ReturnType<typeof factoryReview>;
function context(call: ImportedCall, review: Review) {
  const { get, errors, pending, text, object, callback, prod, warnings } =
    review;
  function optionalText(key: string) {
    if (get(key) !== absent) text(key);
  }
  function methods(key: string, ...names: string[]) {
    if (object(key)) for (const name of names) callback(key + "." + name);
  }
  function range(key: string, max: number, min = 1) {
    const v = get(key);
    if (typeof v === "number" && (v > max || v < min))
      errors.add("Set " + key + " between " + min + " and " + max);
  }
  function endpoint(key: string, relative = false, origin = false) {
    if (get(key) === absent) return;
    text(key);
    const v = get(key);
    if (typeof v !== "string") return;
    try {
      const local = relative && /^\/(?![\/\\])/.test(v);
      const url = local ? new URL(v, "https://app.invalid") : new URL(v);
      if (
        url.username ||
        url.password ||
        !["https:", "http:"].includes(url.protocol) ||
        (origin && url.origin !== v)
      )
        throw Error();
      if (url.protocol !== "https:") {
        if (origin) throw Error();
        if (prod) warnings.add("Use HTTPS for " + key + " in production");
      }
    } catch {
      errors.add(
        "Supply a credential-free " +
          (origin
            ? "HTTPS origin"
            : "HTTP(S) URL" + (relative ? " or root-relative path" : "")) +
          " for " +
          key,
      );
    }
  }
  function secondary(key: string, minimum: number) {
    const v = call.argumentLiteral?.(1, key);
    if (v === unknown) pending.add(key);
    else if (
      v !== absent &&
      (typeof v !== "number" || !Number.isSafeInteger(v) || v < minimum)
    )
      errors.add("Set " + key + " to an integer of at least " + minimum);
  }
  function secondCallback(key: string, optional = true) {
    const v = call.argumentField?.(1, key)?.callback;
    if (v === unknown) pending.add(key);
    else if (v !== true && !(optional && v === absent))
      errors.add("Supply a function for " + key);
  }
  return {
    ...review,
    call,
    optionalText,
    methods,
    range,
    endpoint,
    secondary,
    secondCallback,
  };
}
export type Input = ReturnType<typeof context>;

function support({ api, get, object, methods, limit }: Input) {
  if (api === "createSupportDesk") methods("db", "select", "insert", "update");
  else if (get("database") !== absent && object("database")) {
    methods("database.db", "select");
    limit("database.answerWithinMs");
    limit("database.purgeGraceMs", 0);
  }
}
function tour({ api, optionalText, get, methods, errors }: Input) {
  if (api === "useSpotlight") {
    optionalText("mobileQuery");
    if (get("actions") !== absent)
      methods("actions", "register", "registerAll", "resolve");
  } else if (api === "useTourDemo") {
    if (get("demo") === absent)
      errors.add("Provide sample demo data separately from the live getter");
  } else optionalText("storageKey");
  if (get("conditions") !== absent)
    methods("conditions", "register", "registerAll", "resolve");
  if (api === "useSpotlight" || api === "useTourDemo")
    methods("controller", "start", "stop");
}
function health(
  {
    call,
    get,
    optionalText,
    object,
    errors,
    pending,
    prod,
    warnings,
    limit,
  }: Input,
  names: string[],
) {
  if (names.length) limit("graceMs", 0);
  optionalText("group");
  if (get("describe") !== absent && object("describe") && names.length) {
    const entries = call.members?.("describe", "registry");
    if (!entries) pending.add("health descriptions");
    for (const entry of entries ?? [])
      if (!entry.name || !names.includes(entry.name))
        errors.add("Use an exported check name in describe");
  }
  if (get("exclude") === absent || !names.length) return;
  const items = call.members?.("exclude", "list");
  if (!items) {
    if (get("exclude") === unknown && !call.objectLiteral?.("exclude"))
      pending.add("excluded checks");
    else errors.add("Supply an array of health check names");
    return;
  }
  const excluded = new Set<string>();
  for (const item of items) {
    const v = item.literal("$self");
    if (v === unknown) pending.add("excluded check name");
    else if (typeof v !== "string" || !names.includes(v))
      errors.add("Choose an excluded check from " + names.join(", "));
    else excluded.add(v);
  }
  if (prod && excluded.size === names.length)
    warnings.add("Keep at least one health check enabled in production");
}
function hotkeys({ api, call, get, methods, object, pending, errors }: Input) {
  if (api === "createHotkeyRegistry") {
    const now = call.argumentCallback?.(0);
    if (now === unknown) pending.add("clock");
    else if (now !== true && now !== absent)
      errors.add("Supply a hotkey clock function");
    return;
  }
  if (get("target") !== absent)
    methods("target", "addEventListener", "removeEventListener");
  if (get("registry") !== absent) object("registry");
  const prevent = get("preventDefault");
  if (prevent === unknown) pending.add("preventDefault");
  else if (prevent !== absent && typeof prevent !== "boolean")
    errors.add("Set preventDefault to a boolean");
}
const checks: Record<string, (input: Input) => void> = {
  hotkeys,
  absolute: inputs.absolute,
  admin: inputs.admin,
  analytics: options.analytics,
  attribution: options.attribution,
  audience: options.audience,
  blog: options.blog,
  chat: options.chat,
  "chat-matrix": options.matrix,
  collectibles: inputs.collectibles,
  "commerce-barcodes-bwip": inputs.barcode,
  "commerce-operations-promostandards": options.promoStandards,
  "commerce-programs": inputs.programs,
  "commerce-stores": inputs.stores,
  dbml: inputs.dbml,
  devices: options.devices,
  e2ee: options.e2ee,
  "e2ee-mls": options.mls,
  "e2ee-webcrypto": options.webcrypto,
  enrich: options.enrich,
  "esign-docusign": options.docusign,
  "esign-dropbox-sign": options.dropboxSign,
  handoff: options.handoff,
  "key-transparency": options.transparency,
  "key-transparency-memory": options.memoryTransparency,
  "machines-bridge": options.bridge,
  marketplace: inputs.marketplace,
  partnership: options.partnership,
  rapier3d: inputs.rapier,
  rendering: inputs.rendering,
  reports: inputs.reports,
  "scoped-state": options.scopedState,
  "svg-parts": inputs.svgParts,
  theme: inputs.theme,
  "vue-composables": inputs.vue,
  "vulnerabilities-epss": options.epss,
  "vulnerabilities-kev": options.kev,
  "vulnerabilities-osv": options.osv,
  "vulnerabilities-report": inputs.vulnerabilityReport,

  arazzo,
  attach,
  "audience-audiense": audiense,
  "audit-elysia": auditElysia,
  "browser-session": browserSession,
  calendar,
  "commerce-operations": commerceOperations,
  "commerce-wishes": commerceWishes,
  hcss,
  insights,
  "job-sources": jobSources,
  performance,
  procore,
  "product-analytics": productAnalytics,
  quickbooks,
  search,
  support,
  tour,
  vulnerabilities,
  "vulnerabilities-ubuntu": ubuntu,
  "vulnerabilities-witness": witness,
};
export function checkPackage(
  pkg: string,
  call: ImportedCall,
  review: Review,
  healthNames?: string[],
) {
  const check = checks[pkg.slice("@absolutejs/".length)];
  if (!check && !healthNames) return;
  const input = context(call, review);
  if (healthNames) health(input, healthNames);
  if (!check) return;
  if (
    !healthNames ||
    [
      "insights",
      "product-analytics",
      "search",
      "support",
      "vulnerabilities",
    ].includes(pkg.slice("@absolutejs/".length))
  )
    check(input);
}

const clients = [
  [
    "commerce-operations-promostandards",
    "createPromoStandardsAdapter",
    ["stock"],
  ],
  ["partnership", "createCandidateLedger", ["entriesFor"]],
  ["handoff", "createHandoffRecorder", ["record", "summary"]],
  ["absolute", "createApiClient", ["get", "post", "patch", "delete", "put"]],
  [
    "chat-matrix",
    "createMatrixChatAdapter",
    ["listMessages", "listConversations", "readChanges"],
  ],
  [
    "esign-docusign",
    "docusignOAuth",
    ["authorizationUrl", "exchangeCode", "refresh", "accounts"],
  ],
  [
    "esign-dropbox-sign",
    "dropboxSignOAuth",
    ["authorizationUrl", "exchangeCode", "refresh", "account"],
  ],
  ["hotkeys", "createHotkeyRegistry", ["register", "pushScope", "popScope"]],
  ["theme", "createThemeStore", ["setPreference", "subscribe"]],

  [
    "browser-session",
    "createBrowserSessionPool",
    ["create", "inspect", "interact", "verify", "close"],
  ],
  [
    "hcss",
    "createHcssClient",
    ["jobs", "jobMaterials", "materialBudgets", "costCodes"],
  ],
  ["job-sources", "createJobSource", ["list"]],
  [
    "quickbooks",
    "createQuickBooksClient",
    ["catalog", "reference", "createBill", "getBillState", "getBill"],
  ],
  [
    "procore",
    "createProcoreClient",
    [
      "uploadFile",
      "projects",
      "users",
      "vendors",
      "locations",
      "costCodes",
      "purchaseOrders",
      "contracts",
      "deliveryLogs",
      "deliveryLog",
      "createDeliveryLog",
    ],
  ],
] as const;
export function integrationMethods(pkg: string): readonly string[] {
  return [
    ...operationMethods(pkg),
    ...(clients.find(([name]) => "@absolutejs/" + name === pkg)?.[2] ?? []),
  ];
}
export const integrationArguments = new Map([
  [
    JSON.stringify([
      "@absolutejs/procore",
      "createProcoreClient",
      "createDeliveryLog",
    ]),
    2,
  ],
  [
    JSON.stringify([
      "@absolutejs/procore",
      "createProcoreClient",
      "uploadFile",
    ]),
    2,
  ],
]);
export function inspectClient(call: ImportedCall, r: Review) {
  const service = inspectOperationMethod(call, r);
  if (service) return service;
  const method = call.method;
  if (
    !method ||
    !clients.some(
      ([name, factory, methods]) =>
        (call.from === "@absolutejs/" + name ||
          (name === "absolute" &&
            call.from === "@absolutejs/absolute/client") ||
          (name === "theme" && call.from === "@absolutejs/theme/react")) &&
        call.name === factory &&
        (methods as readonly string[]).includes(method),
    )
  )
    return;
  const { pending, errors, finish } = r;
  const input = context(call, r);
  function value(index: number, key?: string) {
    return call.argumentLiteral?.(index, key);
  }
  function verify(
    v: ReturnType<typeof value>,
    key: string,
    valid: (v: ReturnType<typeof value>) => boolean,
  ) {
    if (v === unknown) pending.add(key);
    else if (!valid(v)) errors.add("Supply " + key);
  }
  const id = (v: ReturnType<typeof value>) =>
    typeof v === "string" && /^\d{1,30}$/.test(v);
  const ref = (v: ReturnType<typeof value>) =>
    typeof v === "string" && !!v.trim() && v.length <= 512;
  switch (call.name) {
    case "createPromoStandardsAdapter":
      input.text("productId");
      for (const key of ["partIds", "colors", "sizes"])
        if (input.get(key) !== absent)
          for (const item of inputs.list(input, 0, key) ?? [])
            inputs.validate(
              input,
              item.literal("$self"),
              "nonblank " + key,
              inputs.nonblank,
            );
      break;
    case "createCandidateLedger":
      input.text("ownerId");
      if (input.get("intakeId") !== null) input.text("intakeId");
      verify(
        value(1),
        "company or person",
        (v) => v === "company" || v === "person",
      );
      break;
    case "createHandoffRecorder":
      input.text("correlationId");
      if (method === "record") {
        input.text("operation");
        input.text("service");
        inputs.choice(input, "outcome", [
          "started",
          "pending",
          "succeeded",
          "failed",
          "unknown",
        ]);
        inputs.choice(input, "source", [
          "host",
          "external_api",
          "external_surface_report",
          "callback",
          "reconciliation",
        ]);
        input.limit("attempt", 0);
      } else {
        input.optionalText("service");
        input.optionalText("operation");
      }
      break;
    case "createApiClient":
      verify(
        value(0),
        "a root-relative API path",
        (v) => typeof v === "string" && /^\/(?![\/\\])/.test(v),
      );
      break;
    case "createMatrixChatAdapter": {
      const cursor = method === "listMessages" ? 1 : 0;
      if (cursor)
        verify(
          value(0),
          "a Matrix room ID",
          (v) => typeof v === "string" && v.startsWith("!"),
        );
      verify(
        value(cursor),
        "a Matrix cursor or null",
        (v) =>
          v === null ||
          (method !== "listConversations" && typeof v === "string"),
      );
      break;
    }
    case "docusignOAuth":
    case "dropboxSignOAuth":
      if (method === "authorizationUrl" || method === "exchangeCode") {
        if (method === "authorizationUrl" || call.name === "dropboxSignOAuth")
          input.text("state");
        if (method === "exchangeCode") input.text("code");
        if (method === "authorizationUrl" || call.name === "docusignOAuth") {
          input.text("redirectUri");
          input.endpoint("redirectUri");
          if (
            typeof input.get("redirectUri") === "string" &&
            String(input.get("redirectUri")).includes("#")
          )
            errors.add("Remove fragments from the OAuth redirect URI");
        }
      } else
        verify(
          value(0),
          "a nonblank OAuth token",
          (v) => typeof v === "string" && !!v.trim(),
        );
      break;
    case "createHotkeyRegistry":
      verify(
        value(0),
        method === "register" ? "a hotkey binding" : "a scope",
        (v) => typeof v === "string" && !!v.trim(),
      );
      if (method === "register") {
        verify(
          call.argumentCallback?.(1),
          "a hotkey handler",
          (v) => v === true,
        );
        const when = call.argumentField?.(2, "when")?.callback;
        if (when !== absent)
          verify(when, "a hotkey condition function", (v) => v === true);
      }
      break;
    case "createThemeStore":
      if (method === "subscribe")
        verify(
          call.argumentCallback?.(0),
          "a theme listener",
          (v) => v === true,
        );
      else
        verify(
          value(0),
          "light, dark or system",
          (v) =>
            typeof v === "string" && ["light", "dark", "system"].includes(v),
        );
      break;
    case "createBrowserSessionPool": {
      const actor = value(0);
      verify(actor, "an authenticated actor ID", ref);
      if (method === "create") {
        for (const field of ["ownerId", "accountRef", "resourceRef"])
          verify(
            value(1, field),
            "a nonblank " + field + " up to 512 characters",
            ref,
          );
        const owner = value(1, "ownerId");
        if (
          typeof actor === "string" &&
          typeof owner === "string" &&
          actor !== owner
        )
          errors.add("Bind the session owner to the authenticated actor");
        verify(
          value(1, "serviceOrigin"),
          "the exact HTTPS service origin on the default port",
          (v) => {
            if (typeof v !== "string") return false;
            try {
              const url = new URL(v);
              return url.protocol === "https:" && url.origin === v && !url.port;
            } catch {
              return false;
            }
          },
        );
      } else {
        verify(value(1), "a session ID", ref);
        if (method === "interact" || method === "verify") {
          const work = call.argumentCallback?.(2);
          if (work === unknown) pending.add("authorized work callback");
          else if (work !== true)
            errors.add(
              "Supply a work callback that checks authorization before submitting",
            );
        }
      }
      break;
    }
    case "createHcssClient":
      verify(
        value(0),
        method === "jobs"
          ? "a HeavyJob business unit UUID"
          : "a HeavyJob job UUID",
        (v) =>
          typeof v === "string" &&
          /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v),
      );
      break;
    case "createJobSource":
      jobSources(input);
      r.text("board");
      verify(
        value(0, "provider"),
        "greenhouse, lever or ashby",
        (v) =>
          typeof v === "string" && ["greenhouse", "lever", "ashby"].includes(v),
      );
      if (value(1) !== absent) verify(value(1), "an AbortSignal", () => false);
      break;
    case "createQuickBooksClient":
      if (method === "createBill") {
        verify(
          value(1),
          "a request ID with 1–50 letters, digits or hyphens",
          (v) => typeof v === "string" && /^[a-zA-Z0-9-]{1,50}$/.test(v),
        );
        r.text("documentNumber");
        verify(
          value(0, "currency"),
          "USD for the bill currency",
          (v) => v === "USD",
        );
        if (r.get("lines") !== unknown)
          errors.add("Provide a bill lines array");
        quickbooks({ ...input, api: "billPayload" });
      } else if (method === "catalog" || method === "reference") {
        verify(
          value(0),
          "Vendor, Account or Customer",
          (v) =>
            typeof v === "string" &&
            ["Vendor", "Account", "Customer"].includes(v),
        );
        if (method === "reference")
          verify(value(1), "a numeric reference ID", id);
        else if (value(1) !== absent)
          verify(
            value(1),
            "a catalog start position from 1 to 100000",
            (v) =>
              typeof v === "number" &&
              Number.isInteger(v) &&
              v >= 1 &&
              v <= 100000,
          );
      } else verify(value(0), "a numeric bill ID", id);
      break;
    case "createProcoreClient": {
      const positive = (v: ReturnType<typeof value>) =>
        typeof v === "string" && /^[1-9]\d{0,18}$/.test(v);
      verify(value(0), "a positive company ID", positive);
      if (method !== "projects")
        verify(value(1), "a positive project ID", positive);
      if (method === "deliveryLog")
        verify(value(2), "a positive delivery log ID", positive);
      if (method === "deliveryLogs")
        verify(
          value(2),
          "a valid delivery log date",
          (v) =>
            typeof v === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(v) &&
            Number.isFinite(Date.parse(v)) &&
            new Date(v).toISOString().startsWith(v),
        );
      if (method === "createDeliveryLog") {
        r.text("contents");
        r.text("trackingNumber");
        procore({ ...input, api: "deliveryLogPayload" });
      }
      if (method === "uploadFile") {
        verify(
          value(2, "name"),
          "a simple upload filename up to 180 characters",
          (v) =>
            typeof v === "string" &&
            /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/.test(v),
        );
        verify(
          value(2, "contentType"),
          "a PDF, JPEG, PNG or plain text content type",
          (v) =>
            typeof v === "string" &&
            [
              "application/pdf",
              "image/jpeg",
              "image/png",
              "text/plain",
            ].includes(v),
        );
        verify(value(2, "bytes"), "1 byte to 2 MiB of file data", () => false);
      }
      break;
    }
  }
  return finish();
}

export function clientMethodNames(pkg: string) {
  return [
    ...serviceMethodNames(pkg),
    ...clients.flatMap(([path, factory, methods]) =>
      "@absolutejs/" + path === pkg
        ? methods.map((method) => factory + "." + method)
        : [],
    ),
  ].sort();
}
