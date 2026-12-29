# Voice diagnostics

## Package-owned checks

Voice 0.17.2 ships [managed grant and route checks](https://github.com/absolutejs/voice/blob/f2f6ca1a1adb9a4165450505e7e55c14839c5432/diagnostics/diagnostics.ts). Each [adapter](https://github.com/absolutejs/voice-adapters/tree/91892d71c163a05eb375abfd050a90b531bbd48f) ships transport rules in its own `diagnostics.ts`. The OpenAI packages start at 0.3.9 and the other 15 at 0.2.9. Use Doctor 0.147.0 with `--all --production` to include every installed adapter. A focused `--voice` scan runs the host provider and shared wiring checks. Select `--voice-azure` to run just that adapter. No provider contacts a remote service.

Run `bun tests/voice-providers-consumer.mjs` for these versions and `bun tests/voice-consumer.mjs` for the older host rules. The [Voice release](https://github.com/absolutejs/voice/actions/runs/52442786076) and [adapter releases](https://github.com/absolutejs/voice-adapters/actions/runs/52442754472) matched the local archive builds using the repositories’ pinned Bun 1.4.5+absolute.2. All 119 adapter workspace tests passed with that runtime. Stock Bun 1.4.2 failed four WebSocket and billing fixtures on both the unchanged and updated workspace. The 18 individual release gates passed.

For Voice 0.16.0 use Doctor 0.136.0 for the [380 additional option checks across 74 calls](census-audit.md). The original adapter review used Voice 0.1 with Doctor 0.57. For the framework CLI check the bundled Doctor version. Install the adapters used by the application as direct dependencies. See [verified versions](coverage.md). Use `absolute doctor` or `absolute-doctor` in a standalone Bun project.

## Doctor 0.137 offline sign-off

This review covers Voice 0.16.0, the OpenAI and Whisper adapters at 0.3.7 and the other 15 adapters at 0.2.7. Voice Tester is a separate scenario tool. See the [tracker](completeness.md), [host rules](../src/voice.ts), [adapter handlers](../src/voiceAdapters.ts), [boundary tests](../tests/voice.test.ts) and [packed consumer](../tests/voice-consumer.mjs).

Run `absolute-doctor --voice --production` from the application. To isolate one adapter use its package selector, for example `--voice-google-speech --production`. Both paths check managed transport restrictions at these pins. Remove custom endpoints, request or socket factories, token callbacks and automatic flush options from live provider configs. The built-in Google stream uses gRPC. Gladia, LMNT and Whisper have no managed live route at these pins.

### Host, grants and routing

- On `managedVoiceProviders(...).bind(grant, make)`, supply a factory callback, enforced grant, nonblank identity fields up to 256 characters, a deadline and 1–1,000,000 operations. Standalone costs require a budget, period and positive integer micro limit. Outer costs need request identity, digest, scope, period and limit. Recompute the config digest after changing adapter options. Check the live deadline within one hour.
- On `managedVoiceRouting` calls, use a 1–300,000 ms timeout. Check expiry within 24 hours at runtime. For `render` and `transcribe`, match the grant to the tenant, account, actor, session and revision. Supply raw mono or stereo audio at 8,000–96,000 Hz in pcm_s16le, alaw or mulaw. Adapter-specific rates can be narrower. Only rendering may share a fixed prompt. Keep render text within 16,384 characters.
- For `model`, authorize one request, at most 32,768 output tokens and a grant covering ticket expiry. Match policy fields to the grant or pass a gateway with a run callback and input of up to 65,536 characters. Use transaction-capable clients for the Postgres route store and provider ledger.
- Give `createAcousticBargeInDetector` a positive integer duration and nonblank custom cues. At the default threshold the fixture verifies that voiced PCM marked as a backchannel continues at 599 ms and cancels at 600 ms. Measure real microphone noise and speaker overlap separately.

### Provider checks and fixes

| Adapter | Review and remediation |
| --- | --- |
| AssemblyAI | Use confidence from 0 to 1. Keep minimum silence within maximum turn silence. |
| Azure STT and TTS | Use a region label for default endpoints, a positive connection timeout and a positive style degree. Select raw audio for streaming. |
| Cartesia | Supply a voice ID or numeric embedding. Stream raw pcm_s16le or pcm_f32le, or use 8 kHz companded audio. Managed routes have a narrower encoding set. |
| Deepgram | Separate Flux thresholds from Nova endpointing. Zero disables keepalive. Use nonnegative intervals and confidence from 0 to 1. |
| ElevenLabs | Use raw output. Check WebSocket idle settings against the 1–180 second clamp, keepalive minimum and generation deadline. Clamping produces a warning. |
| Gemini Live | Choose AUDIO or TEXT modalities, positive token and top-K limits and top-P from 0 to 1. |
| Gladia | For fixtures, check the language list and connection timeout. |
| Google Speech REST and streaming | Flush buffered turns explicitly. Use a positive buffer size. Supply a full recognizer path when overriding the streaming default. |
| LMNT | Retired. Migrate live synthesis. For fixtures, match explicit mulaw rates to 8 kHz. |
| Neets | Use PCM, a positive integer sample rate and nonnegative temperature. |
| OpenAI Realtime | Use gpt-transcribe or null for committed transcription, positive silence and speed settings, and a positive token budget or inf. |
| OpenAI Whisper | For fixtures, authorize each turn and flush explicitly. Keep the buffer between 2 and 1,920,000 bytes. |
| PlayHT | Supply user and voice IDs, positive speed and 8 kHz for explicit mulaw rates. |
| Rime | Check the speaker, positive speed scaling and 8 kHz for explicit mulaw rates. |
| Smallest | Supply a voice ID, positive integer PCM rate and positive speed. |
| Soniox | Check language hints for blanks and use a positive connection timeout. |
| Speechmatics | Check region, JWT or key, positive delay and connection timeout. |

The numeric checks include Doctor configuration recommendations. Vendor acceptance still depends on the selected model and account. The scanner follows visible named imports and statically resolved client calls. It defers dynamic inputs. It cannot establish live permission, grant validity, provider availability, billing reconciliation, fallback quality or audio latency.

To repeat, run `bun run build`, `bun test tests/voice.test.ts tests/reviews.test.ts`, `bun tests/voice-consumer.mjs` and `bun tests/recording-consumer.mjs`. The consumer binds synthetic configs without opening live sessions. For an installed release, set `DOCTOR_SPEC` to the exact npm version.

### Release verification

[Doctor 0.137.0](https://github.com/absolutejs/doctor/commit/f18588a1fba0b2233e20c1b7c8367c936e00de86)
passed 474 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51901147910).
The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51901147838)
rebuilt the package and recorded [signed provenance](https://search.sigstore.dev/?logIndex=4591499559).
The local archive, GitHub artifact and public npm download matched byte for byte.
The SHA-512 digest is in [coverage.json](coverage.json).

With `DOCTOR_SPEC=0.137.0`, fresh installs passed the Voice and recording
suites, including the 19 factory checks, managed routing, grant binding,
interruption and readiness. Both regression suites passed across 265
manifests, including 459 broken calls, 1,167 simulated peer outcomes,
145 import pairs and 39 client method pairs. No external audio, calls or
paid provider sessions were used.

## Voice 0.16 browser capture

Run `absolute-doctor --voice --production`. For `managedBrowserVoice`, check
`reconcileInterruption` and, when a capture object is supplied, its
`policy`, `consume` and `overlap` callbacks. An empty capture object fails.
Verify single-use admission, platform policy, mixing permission and restart
behavior on the host. See the [scanner](../src/syncAlerts.ts) and
[recording consumer](../tests/recording-consumer.mjs).

For Media, run `absolute-doctor --media --production`. The same consumer
checks FFmpeg noise suppression timeout and byte limits. Exercise the
installed binary and real input limits separately.

## Offline review

Run `absolute doctor --voice --production`. Doctor reads the package declarations and scans the source without opening sockets, loading the app or placing calls. Direct `voice()` calls need a route, turn and completion callbacks, a session store and at least one STT or realtime adapter. The production scan warns about in-memory stores and prompts a review of connection authorization if no callback is visible. An upstream gateway may already handle it. For Postgres, supply a connection string or a transaction-capable client. Dynamic expressions can require manual verification.

Use a package selector such as `--voice-azure` to review one adapter. Installed versions declare their own options. Credential checks cover presence and input form. They cannot establish that a key is accepted by a vendor.

| Role     | Adapters                                                                                 | Examples                                                                                                                                                                            |
| -------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STT      | AssemblyAI, Azure, Deepgram, Gladia, Google Speech, OpenAI Whisper, Soniox, Speechmatics | Azure needs a region or endpoint. Google Speech can use an access token callback. Speechmatics accepts a JWT. Deepgram Flux and Nova have different turn and transcription options. |
| TTS      | Azure, Cartesia, ElevenLabs, LMNT, Neets, PlayHT, Rime, Smallest                         | Select a voice or speaker. PlayHT also needs a user ID. Check raw streaming format and sample rate. Cartesia accepts an ID or embedding and requires 8 kHz for companded output.    |
| Realtime | Gemini Live, OpenAI Realtime                                                             | Supply raw mono pcm_s16le. Both support 24 kHz. Gemini also accepts 16 kHz. The default Voice format is 24 kHz.                                                                     |

## Readiness evidence

Generate the private readiness report inside the application with its existing trace store, profile, provider lists, routing or capability checks and media report. Configure `traceMaxAgeMs` for the operational window you intend to review. Include live latency thresholds for your service. Explicit proof loaders are application code and can access external services.

```ts
import {
  buildVoiceProductionReadinessReport,
  inspectVoiceReadiness,
} from "@absolutejs/voice";

const report = await buildVoiceProductionReadinessReport(options);
await Bun.write("voice.json", JSON.stringify(inspectVoiceReadiness(report)));
```

Run `absolute doctor --voice --evidence voice.json` within 60 seconds of the original check. The projection contains counts, coverage flags and fixed issue groups. Keep raw traces, audio, proof links, labels, identifiers and error messages in the app. Local files are operator-supplied snapshots and are limited to 4 KiB.

The existing Voice gate determines failures. Doctor also flags degraded providers, failed sessions and unresolved errors. A successful fallback, no recent provider activity, no sessions or missing media or routing evidence warrants a warning. Active counts reflect provider and modality pairs with successful runs in the minute before the report. The private Voice report contains individual remediation steps.

## Regression checks

Run `bun tests/voice-consumer.mjs` in Doctor against installed tarballs. The consumer verifies all 19 public factories and checks redacted output. Run `bun run verify:manifests` in voice-adapters. Voice's local test suite exercises actual router events, coverage, provider counters and cross-session recovery without vendor calls.

Review [mandatory provider spend admission](payments-review.md#provider-spend-admission-in-billing-027) with the host Billing policy before enabling paid routes.

## Voice 0.2 tools

Run `absolute-doctor --voice --production` with Doctor 0.66. Classify each tool as `read-only` or `side-effect`. Supply a host `authorize` callback for writes, including built-in call actions and HTTP requests. Configure MCP bridge policies by exact remote name. Unlisted tools remain hidden. Review dynamic policies and ensure the host binds each approval to the authenticated caller, business action and exact inputs. Verify durable recovery with a lost result and a fresh worker. A successful static check cannot prove that a tool is read-only or a grant is durable.

## Voice Tester 0.0.4-beta.8

Use `absolute-doctor --voice-tester --production` with Doctor 0.131.0 or later. This selector is separate from `--voice`.

Use `runTwilioScenario` for a direct `wsUrl`. The generic `runScenario`
requires a prebuilt transport. A URL alone leaves the caller without the
transport it needs to read audio. For a custom transport, check its ID,
sample rate, readiness promise and frame, playback and shutdown methods.

Doctor checks visible TTS and STT API keys, scenario ID, positive duration
and decision callback. For the Twilio runner and `twilioWsTransport`, use
a wss URL without embedded user information or a fragment. Development
checks also accept loopback ws. Dynamic scenarios and credentials require
host verification. The scan never opens a socket or sends audio.

The [packed consumer](../tests/tooling-consumer.mjs) checks valid, broken,
dynamic, metadata-only and unrelated selections. Verify service access,
caller consent, actual timeouts and transcript handling in a controlled
test environment before running live scenarios.
