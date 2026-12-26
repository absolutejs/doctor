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
function hotkeys({ get, methods, object, pending, errors }: Input) {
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
        call.from === "@absolutejs/" + name &&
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
