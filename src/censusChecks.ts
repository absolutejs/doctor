import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import { factoryReview } from "./factoryReview.js";

function inputs(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  prod: boolean,
) {
  const review = factoryReview(call, loc, pkg, prod, "configuration");
  type Value = ReturnType<typeof call.literal>;
  const arg = (i: number, key?: string) =>
    call.argumentLiteral ? call.argumentLiteral(i, key) : unknown;
  function check(
    value: Value,
    label: string,
    predicate: (v: Value) => boolean,
  ) {
    if (value === unknown) review.pending.add(label);
    else if (!predicate(value)) review.errors.add("Supply " + label);
  }
  function integer(value: Value, key: string, min = 1) {
    check(
      value,
      key + " as an integer of at least " + min,
      (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= min,
    );
  }
  function callback(index: number, key?: string, optional = false) {
    const fn = key
      ? call.argumentField?.(index, key)?.callback
      : call.argumentCallback?.(index);
    if (fn === unknown) review.pending.add(key ?? "callback");
    else if (fn !== true && !(optional && fn === absent))
      review.errors.add(
        "Supply a function for " + (key ?? "argument " + (index + 1)),
      );
  }
  return { ...review, call, arg, integer, check, callbackAt: callback };
}
type Input = ReturnType<typeof inputs>;
function expo({
  call,
  api,
  get,
  text,
  check,
  errors,
  callback,
  callbackAt,
  arg,
  limit,
  prod,
  warnings,
}: Input) {
  if (call.invalidOptions) errors.add("Use an Expo Auth options object");
  if (get("storagePrefix") !== absent)
    check(
      get("storagePrefix"),
      "a 1–80 character storagePrefix using letters, digits, dots, underscores or hyphens",
      (v) => typeof v === "string" && /^[a-zA-Z0-9._-]{1,80}$/.test(v),
    );
  check(get("redirectUri"), "an absolute app redirect URI", (v) => {
    const url = typeof v === "string" ? URL.parse(v) : null;
    return (
      !!url &&
      !url.username &&
      !url.password &&
      !["javascript:", "data:", "file:"].includes(url.protocol)
    );
  });
  if (api === "createAbsoluteExpoAuthAdapters") {
    if (get("launchUrlTimeoutMs") !== absent)
      check(
        get("launchUrlTimeoutMs"),
        "a finite nonnegative launch URL timeout",
        (v) => typeof v === "number" && Number.isFinite(v) && v >= 0,
      );
  } else {
    text("clientId");
    check(
      get("issuer"),
      "an HTTPS issuer without credentials, query or fragment",
      (v) => {
        const url = typeof v === "string" ? URL.parse(v) : null;
        if (!url || url.username || url.password || url.search || url.hash)
          return false;
        if (url.protocol === "https:") return true;
        if (
          url.protocol !== "http:" ||
          !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        )
          return false;
        if (prod) warnings.add("Verify the loopback issuer in production");
        return true;
      },
    );
    limit("clockSkewMs", 0);
    for (const key of ["fetch", "now", "beforeSignOut"]) callback(key, true);
  }
  if (arg(1) !== absent)
    for (const key of [
      "appState.addEventListener",
      "linking.addEventListener",
      "linking.getInitialURL",
      "secureStore.deleteItemAsync",
      "secureStore.getItemAsync",
      "secureStore.setItemAsync",
      "secureStore.isAvailableAsync",
      "webBrowser.openAuthSessionAsync",
    ])
      callbackAt(1, key);
}
function eden({
  api,
  call,
  arg,
  check,
  integer,
  callbackAt,
  pending,
  prod,
  warnings,
  errors,
}: Input) {
  if (api === "withResponseDeadline") {
    if (arg(0) !== absent) callbackAt(0, undefined, true);
    if (arg(1, "ms") !== absent) integer(arg(1, "ms"), "a response deadline");
    if (arg(1, "methods") !== absent) {
      const items = call.argumentMembers?.(1, "methods", "list");
      if (!items) {
        if (arg(1, "methods") === unknown) pending.add("deadline methods");
        else errors.add("Supply a method list");
      }
      for (const item of items ?? []) {
        const method = item.literal("$self");
        check(
          method,
          "an HTTP method",
          (v) => typeof v === "string" && /^[A-Za-z-]+$/.test(v),
        );
        if (
          prod &&
          typeof method === "string" &&
          !["GET", "HEAD"].includes(method.toUpperCase())
        )
          warnings.add(
            "Review retries after a deadline. A server may still complete a write",
          );
      }
    }
  } else if (api === "normalizeOffsetPage") {
    if (call.invalidOptions || arg(0) === absent)
      errors.add("Supply a pagination request");
    for (const key of ["defaultLimit", "maxLimit"]) integer(arg(1, key), key);
    const max = arg(1, "maxLimit"),
      def = arg(1, "defaultLimit");
    if (typeof max === "number" && typeof def === "number" && max < def)
      warnings.add("Eden clamps defaultLimit to maxLimit");
  } else {
    const keys =
      api === "getPageCount"
        ? ["total", "pageSize"]
        : api === "clampPageIndex"
          ? ["pageIndex", "total", "pageSize"]
          : ["pageIndex", "pageSize", "rowCount", "total"];
    keys.forEach((k, i) => integer(arg(i), k, k === "pageSize" ? 1 : 0));
  }
}
function recovery({ api, check, get, object, errors, text, callback }: Input) {
  const prefix = api === "binding" ? "" : "plan.";
  if (!prefix || object("plan")) {
    for (const key of [
      "tenant",
      "project",
      "environment",
      "target",
      "revision",
      "vault",
    ])
      check(
        get(prefix + key),
        prefix + key + " using 1–180 plan identifier characters",
        (v) => typeof v === "string" && /^[a-zA-Z0-9._:/-]{1,180}$/.test(v),
      );
    check(
      get(prefix + "engine"),
      "postgres, mysql or sqlite",
      (v) =>
        typeof v === "string" && ["postgres", "mysql", "sqlite"].includes(v),
    );
  }
  if (api === "binding") return;
  if (api === "recoverySchedule") {
    check(
      get("kind"),
      "a daily or weekly recovery schedule",
      (v) => v === "daily" || v === "weekly",
    );
    for (const method of ["run", "lookup", "authorize", "verifyReview"])
      callback(method);
    if (object("agency")) {
      text("agency.tenant");
      text("agency.executor");
      check(get("agency.durable"), "durable Agency", (v) => v === true);
      if (
        typeof get("agency.tenant") === "string" &&
        typeof get("plan.tenant") === "string" &&
        get("agency.tenant") !== get("plan.tenant")
      )
        errors.add("Match Agency tenant to the plan");
    }
    if (object("store")) {
      check(
        get("store.durable"),
        "a durable schedule store",
        (v) => v === true,
      );
      callback("store.read");
      callback("store.commit");
    }
    return;
  }
  text("writerPublicKey");
  text("drillPublicKey");
  callback("read");
  const writer = get("writerPublicKey");
  if (typeof writer === "string" && writer === get("drillPublicKey"))
    errors.add("Use independent writer and drill public keys");
}
function doctor({
  call,
  get,
  api,
  callback,
  check,
  limit,
  errors,
  pending,
}: Input) {
  if (call.invalidOptions) errors.add("Supply a Doctor options object");
  if (api === "defineDiagnostics") {
    check(get("contract"), "provider contract 1", (v) => v === 1);
    callback("check");
    return;
  }
  if (get("root") !== absent)
    check(get("root"), "a project directory", nonblank);
  const packages = call.members?.("packages", "list");
  if (get("packages") !== absent && !packages) {
    if (get("packages") === unknown && !call.objectLiteral?.("packages"))
      pending.add("packages");
    else errors.add("Select packages with a list");
  }
  for (const row of packages ?? [])
    check(row.literal("$self"), "a package name", nonblank);
  if (api !== "runDiagnostics") return;
  for (const key of [
    "production",
    "metadataOnly",
    "build",
    "all",
    "fix",
    "dryRun",
    "requireManagedSchedules",
    "trackAliases",
  ])
    if (get(key) !== absent)
      check(get(key), "boolean " + key, (v) => typeof v === "boolean");
  limit("timeoutMs");
  if (
    get("build") === true &&
    (get("all") === true ||
      get("metadataOnly") === true ||
      get("packages") === absent ||
      (packages &&
        !packages.some((item) => item.literal("$self") === unknown) &&
        new Set(packages.map((item) => item.literal("$self"))).size !== 1))
  )
    errors.add("Select one build-capable package for a build check");
}
const nonblank = (v: unknown) => typeof v === "string" && !!v.trim();
function replica({ arg, check }: Input) {
  check(arg(0), "a replica name", nonblank);
  if (arg(1) !== absent)
    check(arg(1), "initial text", (v) => typeof v === "string");
}
function engagement({ arg, check }: Input) {
  check(arg(1), "a company name", nonblank);
  check(arg(2), "a company website", nonblank);
}
function postgresPush({ arg, integer }: Input) {
  if (arg(2) !== absent) integer(arg(2), "a legacy inventory limit");
}
const functions: [string, string[], (r: Input) => void][] = [
  [
    "auth-expo",
    ["createAbsoluteExpoAuthAdapters", "createAbsoluteExpoAuthClient"],
    expo,
  ],
  [
    "eden",
    [
      "normalizeOffsetPage",
      "withResponseDeadline",
      "getPageCount",
      "clampPageIndex",
      "getPageRange",
    ],
    eden,
  ],
  [
    "recovery",
    ["binding", "createRecoveryAuthority", "managedRecovery"],
    recovery,
  ],
  ["recovery/schedules", ["recoverySchedule"], recovery],
  [
    "doctor",
    ["defineDiagnostics", "runDiagnostics", "diagnose", "listPackages"],
    doctor,
  ],
  ["sync-automerge", ["createAutomergeText"], replica],
  ["sync-loro", ["createLoroText"], replica],
  ["sync-yjs", ["createYjsText"], replica],
  ["engagement", ["selectCompanyIdentity", "companyIdentityMatch"], engagement],
  ["dispatch-push-postgres", ["inventoryLegacyDispatch"], postgresPush],
];
export function censusApis(pkg: string): [string, string[]][] {
  return functions
    .filter(([path]) => "@absolutejs/" + path.split("/")[0] === pkg)
    .map(([path, names]) => ["@absolutejs/" + path, names]);
}
export function inspectCensus(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  prod: boolean,
) {
  if (call.method || call.asValue) return;
  const row = functions.find(
    ([path, names]) =>
      "@absolutejs/" + path === call.from && names.includes(call.name),
  );
  if (!row) return;
  const review = inputs(call, loc, pkg, prod);
  row[2](review);
  return review.finish();
}
