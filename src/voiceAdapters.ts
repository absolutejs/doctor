import { contracts } from "./censusContracts.js";
import { absent, unknown, type ImportedCall } from "./source.js";

// The manifest checks credentials and settings. These rules check the wire
// representation and interactions between options in the pinned adapters.
function context(
  call: ImportedCall,
  invalid: string[],
  pending: string[],
  warnings: string[],
) {
  const get = (key: string) => call.literal(key);
  function check(
    key: string,
    valid: (v: ReturnType<typeof get>) => boolean,
    message: string,
    advisory = false,
  ) {
    const v = get(key);
    if (v === absent) return;
    if (
      v === unknown &&
      !call.objectLiteral?.(key) &&
      !call.isArray?.(key) &&
      call.callback?.(key) !== true
    )
      pending.push(key);
    else if (!valid(v)) (advisory ? warnings : invalid).push(message);
  }
  const positive = (key: string, min = 1) =>
    check(
      key,
      (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= min,
      key + " must be an integer of at least " + min,
    );
  const fraction = (key: string) =>
    check(
      key,
      (v) => typeof v === "number" && v >= 0 && v <= 1,
      "Choose " + key + " between zero and one",
    );
  const speed = (key = "speed") =>
    check(
      key,
      (v) => typeof v === "number" && Number.isFinite(v) && v > 0,
      "Choose a positive " + key,
    );
  function strings(key: string, choices?: string[]) {
    if (get(key) === absent) return;
    const entries = call.members?.(key, "list");
    if (!entries && get(key) === unknown && !call.objectLiteral?.(key)) {
      pending.push(key);
      return;
    }
    if (!entries?.length) {
      invalid.push("Supply a nonempty list for " + key);
      return;
    }
    for (const item of entries) {
      const value = item.literal("$self");
      if (value === unknown) pending.push(key);
      else if (
        typeof value !== "string" ||
        !value.trim() ||
        (choices && !choices.includes(value))
      ) {
        invalid.push(
          "Check " +
            key +
            (choices ? " using " + choices.join(" or ") : " for blank entries"),
        );
        break;
      }
    }
  }
  function telephony(key: string) {
    if (get(key) === "mulaw")
      check(
        "sampleRate",
        (v) => v === 8000,
        "Match sampleRate to the 8000 Hz mulaw stream",
      );
  }
  function region() {
    if (get("baseUrl") === absent)
      check(
        "region",
        (v) => typeof v === "string" && /^[a-z0-9-]+$/i.test(v),
        "Supply a region label without a domain or path",
      );
  }
  return {
    get,
    check,
    positive,
    speed,
    fraction,
    strings,
    telephony,
    region,
    invalid,
  };
}
type Context = ReturnType<typeof context>;
export const voiceAdapters = {
  assemblyai({ positive, fraction, get, invalid }: Context) {
    fraction("endOfTurnConfidenceThreshold");
    positive("minEndOfTurnSilenceWhenConfident", 0);
    positive("maxTurnSilence");
    const min = get("minEndOfTurnSilenceWhenConfident"),
      max = get("maxTurnSilence");
    if (typeof min === "number" && typeof max === "number" && min > max)
      invalid.push("Keep minimum turn silence within maxTurnSilence");
  },
  azureSTT({ region, positive }: Context) {
    region();
    positive("connectTimeoutMs");
  },
  azureTTS({ region, speed }: Context) {
    region();
    speed("styleDegree");
  },
  cartesia({ check, positive }: Context) {
    check(
      "outputFormat.container",
      (v) => v === "raw",
      "Stream Cartesia in a raw container",
    );
    check(
      "outputFormat.encoding",
      (v) =>
        typeof v === "string" &&
        ["pcm_s16le", "pcm_f32le", "pcm_mulaw", "mulaw", "pcm_alaw"].includes(
          v,
        ),
      "Choose a supported raw Cartesia encoding",
    );
    positive("outputFormat.sampleRate");
  },
  deepgram({ positive, fraction, check }: Context) {
    positive("keepAliveMs", 0);
    positive("connectTimeoutMs");
    positive("eotTimeoutMs");
    fraction("eotThreshold");
    fraction("eagerEotThreshold");
    check(
      "endpointing",
      (v) =>
        v === false ||
        (typeof v === "number" && Number.isSafeInteger(v) && v >= 0),
      "Set endpointing to false or nonnegative milliseconds",
    );
  },
  elevenlabs({ get, check }: Context) {
    if (get("transport") !== "websocket") return;
    check(
      "websocket.inactivityTimeoutSec",
      (v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 180,
      "ElevenLabs rounds and clamps inactivityTimeoutSec to 1–180 seconds",
      true,
    );
    const idle = get("websocket.finalIdleTimeoutMs");
    for (const [field, min] of [
      ["keepAliveIntervalMs", 1000],
      ["finalIdleTimeoutMs", 50],
      [
        "generationTimeoutMs",
        typeof idle === "number" ? Math.max(50, idle) : 50,
      ],
    ] as const)
      check(
        "websocket." + field,
        (v) => typeof v === "number" && v >= min,
        "ElevenLabs raises short " + field + " values to its effective minimum",
        true,
      );
  },
  gemini({ positive, fraction, strings }: Context) {
    strings("responseModalities", ["AUDIO", "TEXT"]);
    positive("maxOutputTokens");
    positive("topK");
    fraction("topP");
  },
  gladia({ positive, strings }: Context) {
    positive("connectTimeoutMs");
    strings("languages");
  },
  googleSpeech({ positive, check }: Context) {
    positive("maxBufferedBytes");
    check(
      "flushOnClose",
      (v) => v === false,
      "Flush Google Speech turns explicitly",
    );
  },
  googleSpeechStream({ strings, check }: Context) {
    strings("languages");
    check(
      "recognizer",
      (v) =>
        typeof v === "string" &&
        /^projects\/[^/\s]+\/locations\/[^/\s]+\/recognizers\/[^/\s]+$/.test(v),
      "Use the full Google recognizer resource path",
    );
    for (const k of ["project", "location"])
      check(
        k,
        (v) => typeof v === "string" && !!v.trim() && !/[/?#\s]/.test(v),
        "Use a single Google resource identifier for " + k,
      );
  },
  lmnt({ telephony, speed }: Context) {
    telephony("format");
    speed();
  },
  neets({ positive, check }: Context) {
    positive("sampleRate");
    check(
      "temperature",
      (v) => typeof v === "number" && Number.isFinite(v) && v >= 0,
      "Supply a nonnegative Neets temperature",
    );
  },
  openai({ positive, speed, check }: Context) {
    check(
      "inputTranscriptionModel",
      (v) => v === null || v === "gpt-transcribe",
      "Use gpt-transcribe or null for committed turns",
    );
    positive("autoCommitSilenceMs");
    speed();
    check(
      "maxOutputTokens",
      (v) =>
        v === "inf" ||
        (typeof v === "number" && Number.isSafeInteger(v) && v > 0),
      "Set maxOutputTokens to a positive integer or inf",
    );
  },
  openaiWhisper({ check }: Context) {
    check("flushOnClose", (v) => v === false, "Flush Whisper turns explicitly");
  },
  playht({ telephony, speed }: Context) {
    telephony("outputFormat");
    speed();
  },
  rime({ telephony, speed }: Context) {
    telephony("audioFormat");
    speed("speedAlpha");
  },
  smallest({ speed }: Context) {
    speed();
  },
  soniox({ strings, positive }: Context) {
    strings("languageHints");
    positive("connectTimeoutMs");
  },
  speechmatics({ speed, positive, region }: Context) {
    region();
    positive("connectTimeoutMs");
    speed("maxDelay");
  },
};
export const voiceFactories = contracts.filter(
  ([path, api]) =>
    path.startsWith("voice-") && Object.hasOwn(voiceAdapters, api),
);
// Older packages have no diagnostics export. Keep their reviewed wire rules
// separate from the pins that now ship their own provider.
export function legacyVoiceAdapter(call: ImportedCall, version?: string) {
  return voiceFactories.some(
    ([path, api]) =>
      call.from === "@absolutejs/" + path &&
      call.name === api &&
      version ===
        (path === "voice-openai" || path === "voice-openai-whisper"
          ? "0.3.7"
          : "0.2.7"),
  );
}
export function pinnedVoiceAdapter(call: ImportedCall, version?: string) {
  return voiceFactories.some(
    ([path, api, pin]) =>
      call.from === "@absolutejs/" + path &&
      call.name === api &&
      pin === version,
  );
}
export function inspectVoiceAdapter(
  call: ImportedCall,
  invalid: string[],
  pending: string[],
  warnings: string[],
) {
  if (!Object.hasOwn(voiceAdapters, call.name)) return;
  voiceAdapters[call.name as keyof typeof voiceAdapters](
    context(call, invalid, pending, warnings),
  );
}
