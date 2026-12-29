# Meeting audit

Run `bun tests/deep-audits.mjs meeting` for the pinned provider and installed consumer. Run `bun tests/deep-audits.mjs --runtime-fixes meeting` to exercise the earlier runtime patch with Voice.

## Source and session checks

- Give a single meeting an initialized source with a format, event subscription, start and stop. Give a manager a factory that creates a fresh source for each call. Use stable session IDs. A retry with the same identity must target the same call. The platform adapter defines the target syntax.
- Supply a speech-to-text adapter with kind `stt` and an open function. Select a primary language for fixed mode and provide secondary languages for switching. Check phrase hint text and roster IDs.
- Use complete raw sample frames and a positive chunk cadence. Check that a production buffer replay is intentional. Buffer sources accept audio, participant, chat, end and error subscriptions. Subscribe to the meeting for transcript turns.
- Use positive health thresholds and a nonnegative grace period. Doctor cannot establish that a service accepted a join or transcribed audio. Check runtime events and the meeting health report.

## Runtime evidence

[Runtime beta.21](https://github.com/absolutejs/meeting/pull/9) makes a retry during startup wait for the pending join. Previously a retry could return a session while the original join subsequently failed. A 44.1 kHz stereo buffer paced at 2 ms also produced 353-byte chunks, splitting four-byte frames. The source now rounds cumulative sample counts and rejects invalid cadence and incomplete frames. Hosts feeding arbitrary byte fragments must assemble complete frames before creating a buffer source.

[Provider beta.22](https://github.com/absolutejs/meeting/pull/10) adds 73 source examples across five imports and five returned methods. Both builds passed 39 package tests. The installed consumer uses Voice 0.0.22-beta.685 with synthetic audio, a silent speech adapter and a controlled failed join. It verifies target isolation, retry outcomes, roster retention and frame sizes without a live call.
