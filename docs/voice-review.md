# Voice diagnostics

For Voice 0.16.0 use Doctor 0.136.0 for the [380 additional option checks across 74 calls](census-audit.md). The original adapter review used Voice 0.1 with Doctor 0.57. For the framework CLI check the bundled Doctor version. Install the adapters used by the application as direct dependencies. See [verified versions](coverage.md). Use `absolute doctor` or `absolute-doctor` in a standalone Bun project.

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
