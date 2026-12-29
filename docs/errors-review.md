# Errors audit

Doctor checks 13 entry points and 19 returned methods. Run `bun tests/deep-audits.mjs errors` for the provider and `bun tests/deep-audits.mjs --runtime-fixes errors` for both earlier runtime builds. The 120 source examples exercise valid, invalid, dynamic and production wiring without invoking application hooks.

## Review the full path

1. Set positive retention limits on the tracker, issue store, event buffer and dedupe cache. The memory store loses issues on restart. Configure a store if you expect alerts on new or regressed issues. An audit sink needs an append method.
2. Use a project and fingerprint for issue reads and mutations. Preserve first and last occurrence ordering, sample counts and severity. A resolved issue reopens on the next occurrence. Ignoring an issue keeps it muted.
3. Configure authorization at ingest or document the trusted upstream boundary. Elysia's browser reporting route uses its own authorization hook. Configuring the main route alone leaves that route unchecked. Give the two routes distinct paths. Verify any replacement redaction policy separately.
4. Wire the buffer and store to a drainer. Keep the interval within the timer range. Stop and flush at shutdown. Implement `recordCoalesced` when counts must include occurrences beyond retained samples. Record-only adapters cannot guarantee atomic multi-sample writes.
5. Review health thresholds, source-map resolver callbacks and cache size. Confirm storage, maps and notification delivery separately. Doctor cannot determine whether external services are healthy.

## Runtime releases

- [0.14.2](https://github.com/absolutejs/errors/pull/14) validates bounds at construction, prevents premature ID eviction at capacity, separates project keys, keeps the earliest occurrence and removes credentials from parsed URL fields. The local suite passed 165 tests. Shared dedupe keys escape colons and percent signs in project names. Coordinate writers for affected projects because a retry across the change can be counted twice until old keys expire.
- [0.14.3](https://github.com/absolutejs/errors/pull/15) fixes an extra write in the record-only drainer and preserves new or regressed alerts across subsequent samples. The one- and three-sample tests previously recorded two and four occurrences. Both passed in the 167-test suite.

The isolated consumer uses in-memory stores, synthetic browser reports, Elysia plugin construction and a local resolver. It verifies issue transitions, capture metrics, redaction, deduplication, draining and negative map caching. The record-only regression starts at 0.14.3. No production events were sent or persisted.

[Provider 0.14.4](https://github.com/absolutejs/errors/pull/16) contains the package-owned checks. Its local build passed all 167 tests.
