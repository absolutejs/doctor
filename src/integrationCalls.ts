import type { factoryReview } from "./factoryReview.js";
import { absent, unknown, type ImportedCall } from "./source.js";

type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
function argumentsOf(call: ImportedCall, r: Review) {
  const { pending, errors } = r;
  const arg = (index: number, key?: string): Value =>
    call.argumentLiteral ? call.argumentLiteral(index, key) : unknown;
  function check(v: Value, label: string, valid: (value: Value) => boolean) {
    if (v === unknown) pending.add(label);
    else if (!valid(v)) errors.add("Provide " + label);
  }
  function count(
    v: Value,
    label: string,
    min = 1,
    max = Number.MAX_SAFE_INTEGER,
  ) {
    check(
      v,
      label,
      (n) =>
        typeof n === "number" &&
        Number.isSafeInteger(n) &&
        n >= min &&
        n <= max,
    );
  }
  function string(v: Value, label: string, max = Infinity) {
    check(
      v,
      label,
      (s) => typeof s === "string" && !!s.trim() && s.length <= max,
    );
  }
  function url(v: Value, label: string, local = false) {
    check(v, label, (s) => {
      if (typeof s !== "string") return false;
      try {
        const u = new URL(s);
        return (
          !u.username &&
          !u.password &&
          (u.protocol === "https:" ||
            (local &&
              u.protocol === "http:" &&
              ["127.0.0.1", "localhost"].includes(u.hostname)))
        );
      } catch {
        return false;
      }
    });
  }
  function objectArg(index: number, label: string) {
    const v = arg(index);
    if (v !== unknown || call.argumentCallback?.(index) === true)
      errors.add("Supply " + label);
    else pending.add(label);
  }
  return { ...r, call, arg, check, count, string, url, objectArg };
}
type Args = ReturnType<typeof argumentsOf>;

function discovery({ arg, url, count, call, pending, errors }: Args) {
  url(
    arg(0),
    "a credential-free HTTPS discovery URL or local development URL",
    true,
  );
  for (const key of ["timeoutMs", "maxBytes"])
    if (arg(1, key) !== absent) count(arg(1, key), "a positive " + key);
  const fetch = call.argumentField?.(1, "fetch")?.callback;
  if (fetch === unknown) pending.add("fetch");
  else if (fetch !== absent && fetch !== true)
    errors.add("Pass a fetch function");
  if (arg(1) !== unknown && arg(1) !== absent)
    errors.add("Supply discovery options as an object");
}
function execution({
  arg,
  string,
  call,
  prod,
  pending,
  check,
  errors,
  warnings,
  objectArg,
  count,
}: Args) {
  objectArg(0, "a valid Arazzo document");
  string(arg(1), "a workflow ID");
  const bypass = arg(2, "allowUnreviewed");
  if (bypass !== absent)
    check(bypass, "a boolean allowUnreviewed", (v) => typeof v === "boolean");
  if (prod && bypass === true)
    warnings.add("Require authorization for operations that change state");
  if (arg(2, "maxSteps") !== absent)
    count(arg(2, "maxSteps"), "a positive workflow step limit");
  for (const name of [
    "executeOperation",
    "authorize",
    "evaluateCriterion",
    "wait",
  ]) {
    const fn = call.argumentField?.(2, "adapter." + name)?.callback;
    if (
      fn === unknown ||
      (name === "authorize" && fn === absent && bypass === unknown)
    )
      pending.add("adapter." + name);
    else if (
      fn !== true &&
      (fn !== absent ||
        name === "executeOperation" ||
        (name === "authorize" && bypass !== true))
    )
      errors.add("Supply adapter." + name + " as a function");
  }
}
function attachment({
  arg,
  call,
  prod,
  warnings,
  url,
  string,
  api,
  errors,
  pending,
}: Args) {
  const src = arg(0);
  if (typeof src === "string" && /^\/(?![\/\\])/.test(src)) {
    if (src.includes("\\"))
      errors.add("Use a same-origin path without backslashes");
  } else
    url(src, "an HTTPS URL without embedded credentials or a same-origin path");
  if (api === "downloadAttachment") {
    string(arg(1), "a filename");
    if (prod && arg(2, "credentials") === "include")
      warnings.add("Review cross-origin credentials before downloading a file");
  } else if (prod && typeof src === "string" && !src.startsWith("/")) {
    const integrity = arg(1, "integrity");
    if (integrity === absent)
      warnings.add(
        "Review the script origin and pin an integrity value for immutable scripts",
      );
    else string(integrity, "a nonblank integrity attribute");
  }
  const options = api === "downloadAttachment" ? 2 : 1;
  if (arg(options) !== absent && arg(options) !== unknown)
    errors.add("Pass an options object");
  if (api === "loadScript" && arg(1) !== absent) {
    const attrs = call.argumentMembers?.(1, "$self", "registry");
    if (!attrs) pending.add("script attributes");
    for (const attr of attrs ?? []) {
      if (attr.name?.toLowerCase() === "src")
        errors.add("Set the script source only through the URL argument");
    }
  }
  if (call.argumentCallback?.(options) === true)
    errors.add("Pass an object instead of a callback");
  if (src === unknown) pending.add("approved origin");
}
function tenders({ arg, call, count, errors, pending, check }: Args) {
  const total = arg(0);
  count(total, "a nonnegative integer total in cents", 0);
  const entries = call.argumentMembers?.(1, "$self", "list");
  if (!entries) {
    if (arg(1) === unknown) pending.add("tenders");
    else errors.add("Supply a tender list");
    return;
  }
  if (!entries.length) errors.add("Supply at least one tender");
  let sum = 0,
    complete = true;
  for (const entry of entries) {
    const amount = entry.literal("amountCents");
    count(amount, "positive integer tender cents");
    if (typeof amount === "number") sum += amount;
    else complete = false;
    check(
      entry.literal("kind"),
      "a supported tender kind",
      (v) =>
        typeof v === "string" &&
        ["card", "cash", "check", "credit", "external"].includes(v),
    );
  }
  if (complete && typeof total === "number" && sum < total)
    errors.add("Cover the total with sufficient tender");
  if (!Number.isSafeInteger(sum))
    errors.add("Keep the tender total within safe integer precision");
}
function reservation({ arg, count, check, objectArg }: Args) {
  objectArg(0, "a reservation creation Date");
  check(
    arg(1),
    "deposit, quote or retail",
    (kind) =>
      typeof kind === "string" && ["deposit", "quote", "retail"].includes(kind),
  );
  for (const name of ["depositMinutes", "quoteMinutes", "retailMinutes"])
    count(arg(2, name), "nonnegative " + name, 0);
}
function webhook({ arg, string, check, call, errors, pending }: Args) {
  string(arg(0), "the original webhook payload");
  if (call.reserialized?.("$self"))
    errors.add("Verify the original request body before parsing it");
  check(
    arg(1),
    "the t=…,s=… signature header",
    (v) => typeof v === "string" && /^t=[^,]+,s=[a-f0-9]{64}$/i.test(v.trim()),
  );
  string(arg(2), "a signing key");
  pending.add("signature verification result and payment reconciliation");
}
function route({ arg, string, call, pending, errors }: Args) {
  string(arg(0), "a pathname");
  if (arg(1, "placeholder") !== absent)
    string(arg(1, "placeholder"), "a nonblank route placeholder");
  if (arg(1, "idPatterns") !== absent) {
    const patterns = call.argumentMembers?.(1, "idPatterns", "list");
    if (!patterns && arg(1, "idPatterns") !== unknown)
      errors.add("Supply an array of ID patterns");
    else if (!patterns || patterns.length)
      pending.add("route regular expressions");
    for (const item of patterns ?? [])
      if (item.literal("$self") !== unknown)
        errors.add("Use regular expressions for route IDs");
  }
}
function tracking({ arg, call, pending, errors, count, string }: Args) {
  const event = arg(1),
    version = arg(2);
  string(event, "a tracking event name");
  count(version, "a positive event version");
  if (arg(3) !== unknown) errors.add("Supply an event payload object");
  const catalog =
    call.members?.("$self", "list") ??
    call.factoryList?.(
      0,
      "@absolutejs/product-analytics",
      "defineTrackingCatalog",
    );
  if (call.objectLiteral?.("$self") || arg(0) !== unknown)
    errors.add("Supply the tracking catalog array");
  if (!catalog || typeof event !== "string" || typeof version !== "number") {
    pending.add("event catalog");
    return;
  }
  const definition = catalog.find(
    (entry) =>
      entry.literal("event") === event && entry.literal("version") === version,
  );
  if (!definition) {
    if (
      catalog.some(
        (entry) =>
          entry.literal("event") === unknown ||
          entry.literal("version") === unknown,
      )
    )
      pending.add("event catalog");
    else errors.add("Choose an event and version declared in this catalog");
    return;
  }
  const fields = definition.entries?.("fields"),
    payload = call.argumentMembers?.(3, "$self", "registry");
  if (!fields || !payload) {
    pending.add("tracking payload");
    return;
  }
  const byName = new Map(fields.map((f) => [f.name, f]));
  for (const field of fields) {
    if (field.literal("required") === unknown) pending.add("required fields");
    if (
      field.literal("required") === true &&
      !payload.some((p) => p.name === field.name)
    )
      errors.add("Supply every required tracking field");
  }
  for (const item of payload) {
    const spec = byName.get(item.name);
    if (!spec) {
      errors.add("Remove undeclared tracking fields");
      continue;
    }
    const value = item.literal("$self"),
      kind = spec.literal("kind"),
      min = spec.literal("minimum"),
      max = spec.literal("maximum"),
      values = spec.list?.("values");
    if (
      min === unknown ||
      max === unknown ||
      (spec.literal("values") !== absent &&
        (!values || values.includes(unknown)))
    )
      pending.add("field constraints");
    if (value === unknown || kind === unknown) pending.add("tracking field");
    else if (
      typeof value !== kind ||
      (typeof value === "string" &&
        ((max !== unknown &&
          value.length > (typeof max === "number" ? max : 256)) ||
          (typeof min === "number" && value.length < min))) ||
      (typeof value === "number" &&
        ((typeof min === "number" && value < min) ||
          (typeof max === "number" && value > max))) ||
      (typeof value === "string" &&
        values &&
        !values.includes(unknown) &&
        !values.includes(value))
    )
      errors.add("Match the catalog field type, bounds and allowed values");
  }
}
function requester({ objectArg, call, errors, api, get }: Args) {
  objectArg(
    0,
    "a " +
      (api === "forRequesterTicket" ? "ticket" : "message") +
      " from the support desk",
  );
  if (call.isArray?.("$self")) errors.add("Project one record at a time");
  if (call.objectLiteral?.("$self")) {
    if (api === "forRequesterTicket" && get("fix") === absent)
      errors.add("Pass the complete ticket with fix or null");
    if (api === "forRequesterMessage" && get("meta") === absent)
      errors.add("Pass the complete message with meta or null");
  }
}
function tourRegistry({ arg, string, call, errors }: Args) {
  if (
    call.isArray?.("$self") ||
    call.callback?.("$self") === true ||
    call.objectLiteral?.("$self")
  )
    errors.add("Use a string namespace");
  if (arg(0) !== absent) string(arg(0), "a nonblank tour namespace");
}
function witnessState({ api, arg, check, objectArg }: Args) {
  const rotate = api === "rotateEvidenceWitnessSigningState";
  if (rotate)
    objectArg(0, "the persisted witness state with transition history");
  const timestamp = arg(rotate ? 1 : 0);
  if (timestamp !== absent)
    check(
      timestamp,
      "an ISO timestamp for the signing state",
      (v) =>
        typeof v === "string" &&
        /^\d{4}-\d\d-\d\dT/.test(v) &&
        Number.isFinite(Date.parse(v)),
    );
}
function schema({ arg, call, errors, pending }: Args) {
  if (arg(0) !== unknown || call.isArray?.("$self"))
    errors.add("Pass the Bun SQL handle used by the witness store");
  else if (
    call.objectLiteral?.("$self") &&
    call.callback?.("unsafe") === absent
  )
    errors.add(
      "Initialize the schema with a Bun SQL handle that supports unsafe",
    );
  else pending.add("schema initialization before using the same SQL store");
}
function feed({
  api,
  object,
  callback,
  limit,
  required,
  get,
  text,
  prod,
  warnings,
  call,
}: Args) {
  required("maxStaleMs");
  limit("maxStaleMs", 0);
  limit("timeoutMs");
  if (object("adapter")) {
    callback("adapter.fetch");
    if (object("adapter.descriptor"))
      for (const key of ["id", "name", "url"])
        text("adapter.descriptor." + key);
  }
  if (object("store")) {
    callback("store.load");
    callback("store.save");
  }
  if (api === "syncFeedRecorded") {
    if (object("history")) {
      callback("history.append");
      callback("history.list");
    }
    callback("clock", true);
    if (get("runId") !== absent) text("runId");
  }
  const store = call.factory("store");
  if (
    prod &&
    typeof store !== "symbol" &&
    store.from === "@absolutejs/vulnerabilities" &&
    store.name === "createMemoryFeedStore"
  )
    warnings.add("Use durable storage for feed snapshots across restarts");
}
function scanPolicy({ get, check, text, limit, object }: Args) {
  text("root");
  for (const key of ["committed", "offline"])
    if (get(key) !== absent)
      check(get(key), "a boolean " + key, (v) => typeof v === "boolean");
  for (const key of ["sourceTimeBudgetMs", "databaseUpdateTimeoutMs"])
    limit(key);
  if (get("only") !== absent)
    check(
      get("only"),
      "a supported report scope",
      (v) => v === "source" || v === "dependencies" || v === "image",
    );
  if (get("trackedFiles") !== absent) object("trackedFiles");
}
function evidence({
  api,
  object,
  get,
  call,
  errors,
  pending,
  check,
  prod,
  warnings,
}: Args) {
  const signing = api === "signVulnerabilityEvidenceBundle";
  if (signing) {
    object("identity");
    object("payload");
    if (get("signedAt") !== absent)
      check(
        get("signedAt"),
        "a valid signing timestamp",
        (v) => typeof v === "string" && Number.isFinite(Date.parse(v)),
      );
  } else object("bundle");
  const key = signing ? "transitions" : "trustedKeys";
  if (get(key) !== absent && !call.isArray?.(key)) {
    if (get(key) === unknown) pending.add(key);
    else errors.add("Supply an array for " + key);
  }
  if (
    prod &&
    !signing &&
    (get(key) === absent || call.members?.(key, "list")?.length === 0)
  )
    warnings.add(
      "Verify the signer against independent trusted keys before accepting evidence",
    );
}

type Rule = (input: Args) => void;
export const calls: [string, string, Rule][] = [
  ["arazzo", "discoverArazzo", discovery],
  ["arazzo", "executeArazzoWorkflow", execution],
  ["attach", "loadScript", attachment],
  ["attach", "downloadAttachment", attachment],
  ["commerce-operations", "validateTenders", tenders],
  ["commerce-operations", "reservationExpiresAt", reservation],
  ["commerce-wishes", "verifyWishesWebhook", webhook],
  ["performance", "routeShape", route],
  ["product-analytics", "validateTrackingEvent", tracking],
  ["support", "forRequesterTicket", requester],
  ["support", "forRequesterMessage", requester],
  ["tour", "useTourController", tourRegistry],
  ["tour", "useTourActions", tourRegistry],
  ["tour", "useTourConditions", tourRegistry],
  ["vulnerabilities", "syncFeed", feed],
  ["vulnerabilities", "syncFeedRecorded", feed],
  ["vulnerabilities/scan", "scanProject", scanPolicy],
  [
    "vulnerabilities/evidence-bundle",
    "signVulnerabilityEvidenceBundle",
    evidence,
  ],
  [
    "vulnerabilities/evidence-bundle",
    "verifyVulnerabilityEvidenceBundle",
    evidence,
  ],
  [
    "vulnerabilities-witness/postgres",
    "ensurePostgresEvidenceWitnessSchema",
    schema,
  ],
  [
    "vulnerabilities-witness",
    "createEvidenceWitnessSigningState",
    witnessState,
  ],
  [
    "vulnerabilities-witness",
    "rotateEvidenceWitnessSigningState",
    witnessState,
  ],
];
export function inspectOperation(rule: Rule, call: ImportedCall, r: Review) {
  rule(argumentsOf(call, r));
  return r.finish();
}

function calendarMethod({
  call,
  get,
  text,
  errors,
  check,
  string,
  count,
  url,
}: Args) {
  const method = call.method;
  const calendar = get("calendarId");
  if (calendar !== absent)
    string(calendar, "a calendar ID up to 1024 characters", 1024);
  if (method === "listEvents") {
    const sync = get("syncToken"),
      start = get("timeMin"),
      end = get("timeMax");
    if (call.invalidOptions) errors.add("Supply list options as an object");
    for (const key of ["syncToken", "pageToken"])
      if (get(key) !== absent) text(key);
    for (const dt of [start, end] as const)
      if (dt !== absent)
        check(
          dt,
          "an RFC3339 timestamp with an offset",
          (v) =>
            typeof v === "string" &&
            /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(v) &&
            Number.isFinite(Date.parse(v)),
        );
    if (
      typeof sync === "string" &&
      (typeof start === "string" || typeof end === "string")
    )
      errors.add("Remove time filters when continuing a sync token");
    if (
      typeof start === "string" &&
      typeof end === "string" &&
      Date.parse(start) >= Date.parse(end)
    )
      errors.add("End the calendar range after it starts");
    if (get("singleEvents") !== absent)
      check(
        get("singleEvents"),
        "a boolean singleEvents",
        (v) => typeof v === "boolean",
      );
    if (get("maxResults") !== absent)
      count(get("maxResults"), "a page size of 1–2500", 1, 2500);
  } else if (method === "publish") {
    text("title");
    check(
      get("key"),
      "a durable event UUID",
      (v) =>
        typeof v === "string" &&
        /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v),
    );
    check(
      get("date"),
      "a real YYYY-MM-DD event date",
      (v) =>
        typeof v === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().startsWith(v),
    );
  } else {
    check(
      get("id"),
      "a channel ID of 1–64 letters, digits, underscores or hyphens",
      (v) => typeof v === "string" && /^[\w-]{1,64}$/.test(v),
    );
    if (method === "stop") {
      string(get("resourceId"), "the resource ID returned by watch", 2048);
      return;
    }
    const address = get("address"),
      token = get("token");
    url(address, "a public HTTPS receiver");
    if (typeof address === "string" && address.includes("#"))
      errors.add("Remove the callback URL fragment");
    string(token, "a channel token up to 256 characters", 256);
    if (
      typeof token === "string" &&
      (/[\r\n]/.test(token) || token === call.receiverLiteral?.("accessToken"))
    )
      errors.add("Use a distinct random channel secret without line breaks");
    if (get("ttlSeconds") !== absent)
      count(
        get("ttlSeconds"),
        "a watch lease of 60–604800 seconds",
        60,
        604800,
      );
  }
}
function audienseMethod({ call, arg, string, pending, prod, warnings }: Args) {
  for (let i = 0; i < (call.method === "overlap" ? 2 : 1); i++) {
    const ref = arg(i);
    if (ref === unknown) string(arg(i, "id"), "an audience reference ID");
    else string(ref, "a nonblank audience ID");
    const baseline = ref === unknown ? arg(i, "meta.baselineId") : absent;
    const selected =
      baseline === absent
        ? call.receiverLiteral?.("defaultBaselineId")
        : baseline;
    if (selected === absent) {
      if (prod)
        warnings.add(
          "Set a default or per-audience baseline ID to receive affinities",
        );
    } else if (selected === undefined) pending.add("baseline ID");
    else string(selected, "a nonblank baseline ID");
    if (ref === unknown && arg(i, "meta.influencersId") !== absent)
      string(arg(i, "meta.influencersId"), "an influencer report ID");
  }
}
function paymentMethod({
  call,
  arg,
  get,
  text,
  object,
  count,
  check,
  string,
}: Args) {
  if (call.method === "refundTransaction") {
    string(arg(0), "a transaction ID");
    string(arg(1), "a refund idempotency key");
    if (arg(2) !== absent) count(arg(2), "nonnegative refund cents", 0);
    return;
  }
  count(get("amountCents"), "nonnegative order cents", 0);
  if (call.method === "createTokenizedCheckout") {
    text("paymentToken");
    text("idempotencyKey");
    if (get("currency") !== absent)
      check(
        get("currency"),
        "USD for checkout",
        (v) => typeof v === "string" && v.toUpperCase() === "USD",
      );
    if (object("totals"))
      for (const field of ["taxCents", "shippingCents"])
        count(get("totals." + field), "nonnegative " + field, 0);
  } else
    check(
      get("orderId"),
      "an order reference up to 160 letters, digits, colons, underscores or hyphens",
      (v) => typeof v === "string" && /^[\w:-]{1,160}$/.test(v),
    );
}
function registryMethod({ call, arg, string, errors, pending }: Args) {
  if (call.method === "registerAll") {
    const handlers = call.members?.("$self", "registry");
    if (!handlers) {
      if (arg(0) === unknown) pending.add("registry handlers");
      else errors.add("Supply a handler map");
      return;
    }
    for (const h of handlers) {
      if (!h.name?.trim()) errors.add("Name every registry handler");
      const cb = h.callback("$self");
      if (cb === unknown) pending.add("handler");
      else if (cb !== true)
        errors.add("Register functions for every tour entry");
    }
  } else {
    string(arg(0), "a nonblank registry entry name");
    if (call.method === "register") {
      const cb = call.argumentCallback?.(1);
      if (cb === unknown) pending.add("handler");
      else if (cb !== true)
        errors.add("Register a function with the tour registry");
    }
  }
}
function track({ call, arg, string, errors, pending }: Args) {
  string(arg(0), "an event name");
  if (arg(1) === absent) return;
  const entries = call.argumentMembers?.(1, "$self", "registry");
  if (!entries) {
    if (arg(1) === unknown) pending.add("event properties");
    else errors.add("Pass a record of event properties");
    return;
  }
  for (const field of entries) {
    if (
      field.object("$self") ||
      field.items?.("$self") ||
      field.callback("$self") === true
    )
      errors.add("Use scalar event properties");
    else if (field.literal("$self") === unknown) pending.add("event property");
  }
}
function maintenance({ get, count }: Args) {
  count(get("maxKeyAgeMs"), "a positive signing key lifetime");
}
const clientRules: [string, string, string[], Rule][] = [
  [
    "calendar/google",
    "createGoogleCalendarReader",
    ["listEvents"],
    calendarMethod,
  ],
  [
    "calendar/google",
    "createGoogleCalendarWatchClient",
    ["watchEvents", "stop"],
    calendarMethod,
  ],
  [
    "calendar/providers",
    "createCalendarPublisher",
    ["publish"],
    calendarMethod,
  ],
  [
    "audience-audiense",
    "audienseSource",
    ["getAudience", "affinities", "overlap"],
    audienseMethod,
  ],
  [
    "commerce-wishes",
    "createWishesPayment",
    [
      "verifySale",
      "verifyDecline",
      "createTokenizedCheckout",
      "refundTransaction",
    ],
    paymentMethod,
  ],
  [
    "tour",
    "useTourActions",
    ["register", "registerAll", "resolve"],
    registryMethod,
  ],
  [
    "tour",
    "useTourConditions",
    ["register", "registerAll", "resolve"],
    registryMethod,
  ],
  ["insights/browser", "createBrowserTracker", ["track"], track],
  [
    "vulnerabilities-witness",
    "createEvidenceWitnessService",
    ["maintain"],
    maintenance,
  ],
];
export function operationMethods(pkg: string) {
  return clientRules.flatMap(([path, , methods]) =>
    "@absolutejs/" + path.split("/")[0] === pkg ? methods : [],
  );
}
export function inspectOperationMethod(call: ImportedCall, r: Review) {
  const handler = clientRules.find(
    ([path, name, methods]) =>
      call.from === "@absolutejs/" + path &&
      call.name === name &&
      methods.includes(call.method!),
  )?.[3];
  if (handler) return inspectOperation(handler, call, r);
}

export function serviceMethodNames(pkg: string) {
  return clientRules.flatMap(([path, factory, methods]) =>
    "@absolutejs/" + path.split("/")[0] === pkg
      ? methods.map((method) => factory + "." + method)
      : [],
  );
}
