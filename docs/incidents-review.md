# Incidents lifecycle and delivery

Incidents 0.2 owns its contract 1 diagnostics provider. The manifest describes the library. Its runtime rules and Doctor provider share validation of scope, escalation schedules, worker settings, store version and provider retention. Run `absolute doctor --incidents` or `absolute-doctor --incidents`.

```ts
import { createIncidentState } from "@absolutejs/incidents";
const state = createIncidentState({
  tenant: "support",
  key: "checkout",
  escalateAfterMs: [300000, 900000],
});
```

Changing the second delay to 300000 fails both Doctor and runtime validation. An empty array disables escalation. Doctor also checks literal worker options, required store and provider callbacks, and PostgreSQL runner wiring. Dynamic inputs can yield a skip. Metadata-only mode bypasses provider code. No live pages or database connections are needed for these checks.

## Before migrating

Follow the [0.2 migration guide](https://github.com/absolutejs/incidents/blob/47c69df/README.md#migration-from-01). Verify permanent atomic deduplication by the delivery provider. The literal keyRetention declaration alone cannot establish it. Stop 0.1 workers, reconcile ambiguous sends and preserve old delivery evidence. Use contract 2 stores and authoritative incident loads.

Test persistence of each revision and its outbox together. Exercise racing claims, expired leases, lost acknowledgements, stale observations, acknowledgement before dispatch and worsening after acknowledgement. Recovery requires a confirmed page for the same tenant, provider, recipient, incident and episode. An in-flight send may finish after acknowledgement. Confirm full SLO evidence separately with `--slo` and collector tests.

## Reproduce

Run `bun run build` in Doctor, then `bun tests/incidents-consumer.mjs`. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564` to exercise the framework CLI. The fixture checks seven invalid calls, valid literals, dynamic inputs, local names, metadata-only behavior, source privacy and a manual worker run. Override INCIDENTS_SPEC with a local tarball to check a candidate. Incidents runs the store suite against both memory and PostgreSQL when the test database is configured.
