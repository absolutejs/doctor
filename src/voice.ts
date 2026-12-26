import { factoryReview } from "./factoryReview.js";
import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
import type { SelfRule } from "./self.js";
import { counts } from "./reportCounts.js";

type Result = Pick<Check, "status" | "detail">;
const fail = (detail: string): Result => ({ status: "fail", detail });
const groups = new Map([
  ["providers", "Inspect provider availability, rate limits and suppression."],
  ["fallback", "Inspect unrecovered routing attempts."],
  ["sessions", "Check failed or missing call sessions."],
  ["media", "Review media pipeline and browser transport quality."],
  ["routing", "Review routing contracts and provider capabilities."],
  ["latency", "Check live latency and provider SLOs."],
  ["other", "Review the remaining checks in the private Voice report."],
]);
const valid = (list: unknown): list is string[] =>
  Array.isArray(list) &&
  list.length <= groups.size &&
  new Set(list).size === list.length &&
  list.every((key) => groups.has(key));
export function voiceReport(data: Record<string, unknown>): Result | undefined {
  if (
    !counts(
      data,
      "checks",
      "providers",
      "active",
      "degraded",
      "sessions",
      "failedSessions",
      "recovered",
      "unresolved",
    )
  )
    return;
  const {
    checks,
    failures,
    warnings,
    providers,
    active,
    degraded,
    sessions,
    failedSessions,
    recovered,
    unresolved,
    media,
    routing,
    outcome,
  } = data;
  if (
    !checks ||
    !valid(failures) ||
    !valid(warnings) ||
    failures.length + warnings.length > checks ||
    active > providers ||
    degraded > providers ||
    failedSessions > sessions ||
    typeof media !== "boolean" ||
    typeof routing !== "boolean" ||
    outcome !== (failures.length ? "fail" : warnings.length ? "warn" : "pass")
  )
    return;
  const details = [...new Set([...failures, ...warnings])].map(
    (key) => groups.get(key)!,
  );
  if (degraded) details.push(degraded + " degraded providers.");
  if (unresolved) details.push(unresolved + " unresolved provider errors.");
  if (failedSessions) details.push(failedSessions + " failed sessions.");
  if (recovered) details.push(recovered + " fallback recoveries.");
  if (!sessions) details.push("No call sessions observed.");
  if (!active) details.push("No active provider runs observed.");
  if (!media) details.push("Media quality not supplied.");
  if (!routing) details.push("Routing or capability checks not supplied.");
  const status =
    failures.length || degraded || failedSessions || unresolved
      ? "fail"
      : details.length
        ? "warn"
        : "ok";
  return {
    status,
    detail: [
      checks +
        " Voice checks, " +
        active +
        " active providers, " +
        sessions +
        " sessions.",
      ...details,
    ].join(" "),
  };
}

export function voiceHost(
  call: ImportedCall,
  loc: SourceLocation,
  production: boolean,
): Check {
  const invalid: string[] = [],
    pending: string[] = [];
  const missing = call.factory("$self") === absent;
  const value = (key: string) => (missing ? absent : call.literal(key));
  for (const key of ["onTurn", "onComplete"]) {
    const cb = missing ? absent : call.callback?.(key);
    if (cb === unknown) pending.push(key);
    else if (cb !== true) invalid.push("Provide a " + key + " callback");
  }
  const path = value("path");
  if (path === unknown) pending.push("path");
  else if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    !path.trim() ||
    /\s/u.test(path)
  )
    invalid.push("Provide a WebSocket path starting with /");
  const configured = (key: string) =>
    value(key) === unknown && !call.isArray?.(key);
  if (!configured("session")) invalid.push("Provide a session store");
  if (!configured("stt") && !configured("realtime"))
    invalid.push("Provide stt or realtime");
  for (const key of ["stt", "realtime", "tts"])
    if (value(key) !== absent && !configured(key))
      invalid.push("Check the " + key + " adapter");
  const warn =
    production &&
    !call.outsideProduction &&
    call.callback?.("authorizeConnection") === absent;
  if (warn) pending.push("connection authorization in this plugin or upstream");
  return {
    id: "@absolutejs/voice/source/" + loc.id + "/host",
    package: "@absolutejs/voice",
    label: loc.label + " voice",
    source: {
      file: loc.path,
      line: loc.line,
      api: call.name,
      kind: "factory",
      factory: call.name,
      from: call.from,
    },
    status: invalid.length
      ? "fail"
      : warn
        ? "warn"
        : pending.length
          ? "skip"
          : "ok",
    detail:
      [
        ...invalid,
        ...(pending.length ? ["Verify " + pending.join(", ")] : []),
        "Voice call configuration",
      ].join(". ") + ".",
  };
}

export function realtimeFormat(
  call: ImportedCall,
  rates: number[],
): Result | undefined {
  if (!rates.length || call.literal("realtimeInputFormat") === absent) return;
  const expected =
    "Use raw, mono pcm_s16le at " +
    rates.join(" or ") +
    " Hz for this realtime adapter.";
  if (
    call.literal("realtimeInputFormat") !== unknown ||
    call.isArray?.("realtimeInputFormat")
  )
    return fail(expected);
  let dynamic = false;
  for (const [key, values] of [
    ["encoding", ["pcm_s16le"]],
    ["channels", [1]],
    ["container", ["raw"]],
    ["sampleRateHz", rates],
  ] as const) {
    const v = call.literal("realtimeInputFormat." + key);
    if (v === unknown) dynamic = true;
    else if (!values.some((n) => n === v)) return fail(expected);
  }
  if (dynamic)
    return { status: "skip", detail: "Dynamic input format. " + expected };
}
export function streamOptions(
  rule: SelfRule,
  call: ImportedCall,
  invalid: string[],
  pending: string[],
) {
  if (rule.streamFormat) {
    const format = call.literal("outputFormat");
    if (format === unknown) pending.push("outputFormat");
    else if (
      format !== absent &&
      (typeof format !== "string" ||
        !(
          rule.streamFormat === "azure"
            ? /^raw-[1-9][0-9]*(?:k)?hz-(?:8bit-mono-(?:alaw|mulaw|pcm)|16bit-mono-pcm)$/i
            : /^(?:pcm_[1-9][0-9]*|[au]law_8000)$/
        ).test(format))
    )
      invalid.push("Select a supported raw streaming outputFormat");
  }
  if (rule.voiceSelector && call.objectLiteral?.("voice")) {
    const mode = call.literal("voice.mode");
    if (mode === unknown) pending.push("voice.mode");
    else if (mode === "embedding") {
      const vector = call.numericArray?.("voice.embedding");
      if (vector === unknown) pending.push("voice.embedding");
      else if (vector !== true)
        invalid.push("Supply a nonempty numeric voice embedding");
    } else {
      const id = call.literal("voice.id");
      if (mode !== absent && mode !== "id")
        invalid.push("Choose voice mode id or embedding");
      if (id === unknown) pending.push("voice.id");
      else if (typeof id !== "string" || !id.trim())
        invalid.push("Supply a voice id");
    }
  }
  if (rule.voiceSelector) {
    const encoding = call.literal("outputFormat.encoding");
    if (
      encoding === "mulaw" ||
      encoding === "pcm_mulaw" ||
      encoding === "pcm_alaw"
    ) {
      const rate = call.literal("outputFormat.sampleRate");
      if (rate === unknown) pending.push("outputFormat.sampleRate");
      else if (rate !== 8000)
        invalid.push("Use 8000 Hz for companded Cartesia output");
    }
  }
}

// Mirror Voice 0.16 grant parsing. Deadlines and approval require the live
// ledger and clock, so the scanner never claims a grant is authorized.
export const voiceMethods = [
  "managedVoiceProviders.bind",
  "managedVoiceRouting.model",
  "managedVoiceRouting.render",
  "managedVoiceRouting.transcribe",
];
export function inspectVoiceMethod(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  if (
    pkg !== "@absolutejs/voice" ||
    version !== "0.16.0" ||
    call.from !== pkg + "/spend" ||
    !voiceMethods.includes(call.name + "." + call.method)
  )
    return;
  if (call.name === "managedVoiceRouting")
    return inspectRoute(call, loc, pkg, production);
  const { get, errors, pending, object, finish } = factoryReview(
    call,
    loc,
    pkg,
    production,
    "provider-grant",
  );
  function identifier(key: string) {
    const value = get(key);
    if (value === unknown) pending.add(key);
    else if (typeof value !== "string" || !value.trim() || value.length > 256)
      errors.add("Supply 1–256 characters for " + key);
  }
  function amount(key: string, max = Number.MAX_SAFE_INTEGER) {
    const v = get(key);
    if (v === unknown) pending.add(key);
    else if (
      typeof v !== "number" ||
      !Number.isSafeInteger(v) ||
      v <= 0 ||
      v > max
    )
      errors.add(
        "Supply a positive safe integer for " +
          key +
          (max === 1000000 ? " up to 1000000" : ""),
      );
  }
  if (object("$self")) {
    for (const k of [
      "tenant",
      "account",
      "actor",
      "session",
      "revision",
      "provider",
      "grantId",
      "configDigest",
    ])
      identifier(k);
    if (get("enforced") === unknown) pending.add("enforcement");
    else if (get("enforced") !== true)
      errors.add("Require an enforced provider grant");
    amount("deadline");
    amount("maxOperations", 1000000);
    if (object("cost")) {
      const kind = get("cost.kind");
      if (kind === "standalone") {
        identifier("cost.budget");
        identifier("cost.period");
        amount("cost.maximumMicros");
      } else if (kind === "outer") {
        if (object("cost.request")) {
          for (const key of ["scope", "period", "id", "requestDigest"])
            identifier("cost.request." + key);
          amount("cost.request.maximumMicros");
        }
      } else if (kind === unknown) pending.add("cost kind");
      else errors.add("Use standalone or outer grant cost");
    }
  }
  const make = call.argumentCallback?.(1);
  if (make === unknown) pending.add("adapter factory");
  else if (make !== true)
    errors.add("Pass an adapter factory callback to bind");
  if (production && !call.outsideProduction)
    pending.add(
      "live authorization, matching config digest and deadline within one hour",
    );
  return finish();
}

function inspectRoute(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
) {
  const { errors, pending, finish, object, get, prod } = factoryReview(
    call,
    loc,
    pkg,
    production,
    "route",
  );
  const plan = (key: string) => call.argumentLiteral?.(1, key) ?? null;
  type Value = ReturnType<typeof get>;
  const scope = ["tenant", "account", "actor", "session", "revision"];
  function check(key: string, v: Value, valid: (v: Value) => boolean) {
    if (v === unknown) pending.add(key);
    else if (!valid(v)) errors.add("Check " + key);
  }
  const text = (max: number) => (v: Value) =>
    typeof v === "string" && !!v.trim() && v.length <= max;
  const number =
    (max: number, min = 1) =>
    (v: Value) =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
  if (object("$self")) {
    for (const key of [...scope, "model", "approval", "operation"])
      check("ticket " + key, get(key), text(512));
    check("timeoutMs (1–300000)", get("timeoutMs"), number(300000));
    check(
      "ticket expiry in milliseconds",
      get("expiresAt"),
      number(Number.MAX_SAFE_INTEGER),
    );
    const prompt = get("fixedPrompt");
    if (prompt === unknown) pending.add("fixed prompt");
    else if (
      prompt !== absent &&
      (call.method !== "render" || !text(512)(prompt))
    )
      errors.add(
        "Only render may share a nonblank fixedPrompt of at most 512 characters",
      );
  }
  if (call.method === "model") {
    check("a single model request", plan("grant.maxRequests"), (v) => v === 1);
    check(
      "maxOutputTokens (1–32768)",
      plan("grant.maxOutputTokens"),
      number(32768),
    );
    const expiry = get("expiresAt");
    check(
      "model grant covering ticket expiry",
      plan("grant.expiresAt"),
      (v) =>
        typeof v === "number" &&
        Number.isSafeInteger(v) &&
        (typeof expiry !== "number" || v >= expiry),
    );
    if (plan("gateway") !== absent) {
      const run = call.argumentField?.(1, "gateway.run")?.callback;
      if (run === unknown) pending.add("gateway.run");
      else if (run !== true) errors.add("Provide a model gateway run callback");
      check(
        "gateway input",
        plan("input"),
        (v) => typeof v === "string" && v.length > 0 && v.length <= 65536,
      );
    } else {
      for (const key of [
        "scope",
        "period",
        "authorizationId",
        "runId",
        "maxMicros",
        "maxRequests",
      ]) {
        const policy = plan("policy." + key),
          grant = plan("grant." + key);
        if (policy === unknown || grant === unknown)
          pending.add("model policy " + key);
        else if (policy === absent || policy !== grant)
          errors.add("Match model policy " + key + " to the grant");
      }
    }
  } else {
    for (const key of scope) {
      const a = get(key),
        b = plan("grant." + key);
      if (b === unknown) pending.add("grant " + key);
      else if (a !== unknown && b !== a)
        errors.add("Match grant " + key + " to the route ticket");
    }
    check("raw audio container", plan("format.container"), (v) => v === "raw");
    check(
      "alaw, mulaw or pcm_s16le encoding",
      plan("format.encoding"),
      (v) => v === "alaw" || v === "mulaw" || v === "pcm_s16le",
    );
    check("one or two channels", plan("format.channels"), number(2));
    check(
      "sampleRateHz (8000–96000)",
      plan("format.sampleRateHz"),
      number(96000, 8000),
    );
    const render = call.method === "render";
    if (render) {
      check("render voice", plan("voice"), text(512));
      check("render text (1–16384 characters)", plan("text"), text(16384));
    }
    for (const i of render ? [2, 3] : [3]) {
      const cb = call.argumentCallback?.(i);
      if (cb === unknown) pending.add("route callback");
      else if (cb !== true)
        errors.add("Supply a function at argument " + (i + 1));
    }
  }
  if (prod)
    pending.add(
      "expiry within 24 hours, authorization, signal and ledger availability",
    );
  return finish();
}
