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
            ? /^raw-[1-9][0-9]*(?:k)?hz-(?:8bit-mono-(?:alaw|mulaw)|16bit-mono-pcm)$/i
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
