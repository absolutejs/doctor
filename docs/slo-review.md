# SLO release and incident decisions

SLO 0.2 ships a contract 1 provider. The manifest describes a code-first library. Its empty global settings cannot express the relationship between individual measurements and release windows. The provider uses the Doctor source scanner and the package's runtime validation rules.

Use `absolute doctor --slo` or `absolute-doctor --slo`. Static review checks supported calls for valid definitions, counts, explicit full coverage, configured duration, decision age, burn mode, pair sizes, names and thresholds. It does not execute application code or query collectors.

```ts
import { evaluateSlo, sloReleaseGate } from "@absolutejs/slo";
const evaluation = evaluateSlo(
  { id: "checkout", windowMs: 60000, objective: 0.99, minimumSamples: 100 },
  { start: 1000, end: 61000, good: 100, total: 100, complete: true },
);
const gate = sloReleaseGate(evaluation, {
  maxAgeMs: 1000,
  burn: false,
  now: () => 61500, // Test clock only
});
```

Changing end to 60000 breaks coverage. Changing good to 99 exhausts the budget exactly and blocks release at runtime. Changing the clock to 62001 makes the observation stale, so the gate fails and the incident decision holds. Unknown expressions, spreads and reused mutable objects can require runtime validation. A static pass does not establish whether a deployment is healthy.

## Collector integration

- Authorize the collector and bind every measurement to the intended project, environment and release. Measure the half-open interval ending at the last verified ingestion watermark. Supply complete only when the entire interval is covered. Preserve gaps even if counts meet the minimum. Align all pairs to the same end, SLO ID and objective.
- Set maxAgeMs from the host's ingestion policy. Use real decision time for live gates. For tests, inject a clock independent of the watermark. The host owns the list of required pairs. Never filter missing observations or reuse a severity computed earlier.
- Supply explicit budget-only mode or every configured pair. Reuse the same one-hour evaluation in a five-minute / one-hour and one-hour / six-hour configuration. Pass the pairs to evaluateBurnRates for display and to the release and incident functions for independent verification. Treat unknown burn severity as unavailable evidence.
- Block releases and leave incidents unchanged on collection or evaluation errors. With verified evidence, an exhausted budget or critical pair opens a closed incident. Only verified health resolves an open incident.

## Repeat the checks

Run `DOCTOR_SPEC=0.44.0 bun tests/slo-consumer.mjs` and repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. The consumer installs the package, checks good and broken applications, redaction, dynamic inputs, metadata-only mode and unrelated code, and runs the packed gate with a test clock. Use `SLO_SPEC` for a prerelease tarball. SLO's own tests cover thresholds, clock boundaries, consistency of nested counts, duplicate durations, incomplete groups, modified snapshots and incident transitions.
