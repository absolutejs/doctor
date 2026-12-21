# Autoscaler review

Run `bunx @absolutejs/doctor --autoscaler --production` in a project with a direct Autoscaler dependency. On framework versions containing these checks, `absolute doctor --autoscaler --production` uses the same engine. Earlier Autoscaler versions get a migration warning.

## Static checks

Doctor inspects imported factories and visible options without calling readers or providers. It checks fleet identity, store and actuator shape, timers, policy bounds, step and cooldown, threshold order, ratio targets, duplicate signal names, weights and simple returned readings. A production memory store or empty signal list deserves review. Dynamic options may be skipped. A passing check cannot prove freshness, vendor acceptance or cross-process exclusion.

For example, a reader returning `{ score: 1 }` fails because it lacks the measurement time. A reader returning `{ score: 1, observedAt: 123 }` has the expected shape. Runtime code must still compare that timestamp to the current clock.

## Operator verification

1. Stop legacy writers, discard saved 0.3 plans and configure one committed revision history per fleet. Check the [0.4 migration and recovery procedure](https://github.com/absolutejs/autoscaler/blob/896e986b8034/README.md).
2. In a disposable fleet, persist a plan and change the victim identity. Apply should reject it. Race two workers on one revision and verify only one provider call succeeds.
3. Include accepted pending instances in listings. Simulate a lost provider response. After restart, inspect the outstanding operation, fence the previous writer, settle provider effects and submit a reviewed listing. A changed revision or listing must prevent clearance.
4. Observe the outstanding-operation health check and archive review events. Never clear a claim solely because it is old.

The package tests cover runtime behavior. Doctor's tests cover static diagnostics. Run `bun run build && bun tests/autoscaler-consumer.mjs` to check both published Autoscaler integration and the packaged CLI.
