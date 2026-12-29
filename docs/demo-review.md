# Demo

The root entry and `/voiceover` expose the same TTS, Aura, ElevenLabs and render cache factories. Doctor checks their inputs and returned `speak` calls. The root runner checks driver hooks, playback options and `run` script ID and steps. Dynamic driver and script values can require manual review.

- Supply an output directory and an adapter with `open` for local TTS. For remote speech, load the API key at runtime and give the base URL without query or fragment. The adapter appends the speech path. Aura accepts 8000, 16000, 24000 or 48000 Hz.
- Use nonblank narration text. An explicit voice overrides the configured voice. ElevenLabs merges emotion presets after voice settings. Cache manifests can contain narration text, so restrict access to them.
- With `withRenderCache`, use a salt that changes with the model or settings, or supply a custom key. The default uses voice, emotion, salt and text. Returning null from the key function bypasses the cache. Check that playback has a voiceover driver and duration metadata when waiting for narration.

## Verification

[Runtime beta.5](https://github.com/absolutejs/demo/commit/79ef9d0de6559f248228d66a994f3c2dc1d2a359) fixed two stale cache hits. Removing audio while retaining a manifest previously returned a nonexistent path in both ElevenLabs and the wrapper. Both regression tests failed before the change and passed after it. [The published build](https://github.com/absolutejs/demo/actions/runs/52465522014) matched the local archive with integrity `sha512-20rW2ro4TtQ7FAydAevnL1JvbBZQ5yOMUXNZiFCVFr/PSKTV+Z6KF6jUjDSTw3jeCknIbid0L4Tc4f5z3YMBXw==`. The fix checks file existence only. It cannot detect corrupted audio.

The [separate beta.6 provider](provider-releases.md) can be replayed with `bun tests/deep-audits.mjs demo`. The [installed consumer](../tests/demo-consumer.mjs) supplies Sync 2.9.1 and its Elysia peer for the root import. It exercises cache hits and repair, encoded voice IDs, request settings, Aura duration, typed array offsets, listener removal, runner failure and timeline artifacts. All audio and network responses are synthetic. Browser, desktop, recording, FFmpeg and live speech services are outside this review.
