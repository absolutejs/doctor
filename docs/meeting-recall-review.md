# Recall meeting adapter audit

Run `bun tests/deep-audits.mjs meeting-recall` for the pinned provider and installed adapter. Use `bun tests/deep-audits.mjs --runtime-fixes meeting-recall` for the separate runtime regression.

## Source and client checks

- Choose the workspace region or a full API base URL. Inject a client or supply inline settings. Keep credentials out of source. Bound request deadlines, heartbeat backoff and retry counts.
- Use an HTTPS meeting URL and a public WSS endpoint. A managed source receives the meeting URL from its target. Supply websocket events for additional realtime endpoints. A resumed bot retains the configuration it was created with.
- Choose camera output or automatic audio output. Set `enableSpeak` when creating a speaking bot and send MP3 bytes. Review deletion targets and retention policy before removing bots or recorded media.
- Forward socket open and close notifications and feed incoming frames to the matching source. Static checks cannot establish socket reachability, meeting consent, bot identity or successful playback.

## Runtime evidence

[Runtime beta.19](https://github.com/absolutejs/meeting-adapters/pull/11) forwards cancellation and deadlines to inline clients. Concurrent starts share a creation request. Stop waits for an outstanding creation and retires a late bot once. A stale status response no longer ends a resumed socket. Terminal events cancel queued playback and prevent later chat.

[Provider beta.20](https://github.com/absolutejs/meeting-adapters/pull/12) covers four imports and 15 returned methods with 106 source examples. Both builds passed 32 tests, including a local stalled-response test. The installed consumer uses injected HTTP responses, verifies regional routing, pauses creation and heartbeat requests and checks that a resumed call survives the old status response. No live meeting, recorded media or credentials are involved.
