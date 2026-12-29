# Replay audit

Run `bun tests/deep-audits.mjs replay` for 136 source examples and an installed recorder, controller and player. Add `--runtime-fixes` to replay the earlier lifecycle patch.

## Integration checks

- The recorder needs a project and an upload callback. Keep retries idempotent on replay ID and sequence. Resume with a nonnegative sequence. Bound the pending queue and use positive chunk sizes and intervals.
- Review input masking, text masking, blocked subtrees and canvas capture before collecting events. Static review cannot confirm consent or evaluate the contents of a page.
- The controller owns its upload route, session identity and project. Configure nested recorder settings separately. Keep periodic snapshots in a bounded ring. A zero checkout interval disables them. Only acknowledge HTTP 202 as final when the server durably queues the upload. Keep the unload payload within the browser's keepalive budget.
- Check chunk sequence uniqueness and timestamp order before assembly. Give the player a DOM target, an event stream and positive speed. Compare incident time to the same trimmed stream. Monitor storage and dropped chunks separately.

## Release evidence

[Runtime 0.7.2](https://github.com/absolutejs/replay/pull/7) makes recorder stop idempotent, ignores late events and waits for outstanding uploads before the final flush. Give custom uploaders a deadline because a pending upload can delay stop. A failed error observer cannot interrupt retry bookkeeping. The controller rejects nonpositive or noninteger ring sizes before recording starts.

[Provider 0.7.3](https://github.com/absolutejs/replay/pull/8) checks 15 imports and 11 method combinations. Both releases passed 48 tests, type checking, package verification and the local browser build. The installed fixture uses synthetic events and injected engines to test server rendering, failed uploads, late callbacks, gap detection, playback and report-triggered uploads. No live browser session, real user data or remote storage was involved.
