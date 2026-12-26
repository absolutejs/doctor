import type { Check } from "./index.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";

const cli = "@absolutejs/cli",
  demo = "@absolutejs/demo",
  tester = "@absolutejs/voice-tester";
const narration = [
  "createDeepgramAuraVoiceover",
  "createElevenLabsVoiceover",
  "createVoiceTTSVoiceover",
];
const imports = new Map<string, string[]>([
  [cli, ["defineConfig"]],
  [demo, narration],
  [demo + "/voiceover", narration],
  [tester, ["runScenario", "runTwilioScenario", "twilioWsTransport"]],
]);
export function toolingApis(pkg: string) {
  return [...imports].filter(
    ([from]) => from === pkg || from.startsWith(pkg + "/"),
  );
}

function socket(value: string, production: boolean) {
  try {
    const url = new URL(value);
    return (
      !url.username &&
      !url.password &&
      !value.includes("#") &&
      (url.protocol === "wss:" ||
        (!production &&
          url.protocol === "ws:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
    );
  } catch {
    return false;
  }
}

export function inspectTooling(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
): Check | undefined {
  const api = call.name;
  if (
    call.method ||
    !imports.get(call.from)?.includes(api) ||
    !(call.from === pkg || call.from.startsWith(pkg + "/"))
  )
    return;
  const errors = new Set<string>();
  const pending = new Set<string>();
  type Value = ReturnType<ImportedCall["literal"]>;
  function requireValue(
    key: string,
    value: Value,
    valid: (value: Value) => boolean,
    hint: string,
  ) {
    if (value === unknown) pending.add(key);
    else if (!valid(value)) errors.add(hint);
  }
  const text = (v: Value) => typeof v === "string" && !!v.trim();
  function requireText(key: string) {
    requireValue(key, call.literal(key), text, "Supply nonblank " + key);
  }
  function callback(key: string) {
    requireValue(
      key,
      call.callback?.(key) ?? unknown,
      (v) => v === true,
      "Supply a callback for " + key,
    );
  }
  function object(key: string, hint: string) {
    if (call.objectLiteral?.(key)) return true;
    if (call.literal(key) === unknown && !call.isArray?.(key)) pending.add(key);
    else errors.add(hint);
    return false;
  }
  if (call.invalidOptions || call.literal("$self") === absent)
    errors.add("Supply an options object");
  else if (pkg === cli) {
    const deployments = call.members?.("deployments", "list");
    if (deployments) {
      const seen = new Set<string>();
      for (const stage of deployments) {
        if (stage.literal("$self") !== unknown)
          errors.add("Supply a deployment object");
        const name = stage.literal("name");
        requireValue("name", name, text, "Supply a deployment name");
        if (typeof name === "string") {
          if (seen.has(name)) errors.add("Use unique deployment names");
          seen.add(name);
        }
        requireValue(
          "remotePath",
          stage.literal("remotePath"),
          text,
          "Supply a remote env path",
        );
        requireValue(
          "target",
          stage.callback("target"),
          (v) => v === true,
          "Supply a lazy target factory",
        );
      }
    } else if (call.literal("deployments") !== absent) {
      if (
        call.literal("deployments") === unknown &&
        !call.objectLiteral?.("deployments")
      )
        pending.add("deployments");
      else errors.add("Supply a list of deployments");
    }
  } else if (pkg === demo) {
    requireText("outputDir");
    if (api === "createVoiceTTSVoiceover") {
      if (object("tts", "Supply a TTS adapter")) callback("tts.open");
    } else requireText("apiKey");
    const rate = call.literal("sampleRateHz");
    if (api === "createDeepgramAuraVoiceover" && rate !== absent)
      requireValue(
        "sampleRateHz",
        rate,
        (v) => typeof v === "number" && [8000, 16000, 24000, 48000].includes(v),
        "Use a supported Aura sample rate",
      );
  } else {
    if (api === "runScenario") {
      if (
        object(
          "transport",
          "Supply a transport or use runTwilioScenario with wsUrl",
        )
      ) {
        requireText("transport.id");
        requireValue(
          "transport.sampleRateHz",
          call.literal("transport.sampleRateHz"),
          (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0,
          "Supply a positive transport sample rate",
        );
        for (const method of ["onFrame", "close", "silence", "speakPcm"])
          callback("transport." + method);
        if (call.literal("transport.ready") !== unknown)
          errors.add("Supply a transport readiness promise");
        else pending.add("transport.ready");
      }
    } else
      requireValue(
        "wsUrl",
        call.literal("wsUrl"),
        (v) => typeof v === "string" && socket(v, production),
        "Use a credential-free wss URL without a fragment, or loopback ws in development",
      );
    if (api !== "twilioWsTransport") {
      for (const key of ["tts", "stt"])
        if (object(key, "Supply " + key + " options"))
          requireText(key + ".apiKey");
      if (object("scenario", "Supply a scenario")) {
        requireText("scenario.id");
        requireValue(
          "scenario.maxDurationMs",
          call.literal("scenario.maxDurationMs"),
          (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
          "Use a positive scenario duration",
        );
        callback("scenario.decide");
      }
    }
  }
  return {
    id: pkg + "/tooling/" + api + "/" + loc.id,
    package: pkg,
    label: api,
    source: {
      file: loc.path,
      line: loc.line,
      kind: "factory",
      api,
      from: call.from,
      factory: api,
    },
    status: errors.size ? "fail" : pending.size ? "skip" : "ok",
    detail:
      [...errors].join(". ") ||
      (pending.size
        ? "Verify dynamic inputs for " + [...pending].join(", ")
        : "Checked visible options offline."),
  };
}
