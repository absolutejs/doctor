# Health probes and readiness

Health 0.7 owns the contract for probe settings. Its manifest describes the default timeout and which release checks depend on readiness. A valid timeout in metadata cannot show whether a specific probe is disabled by a misspelled kind, shadowed by a duplicate name or graded against reversed limits.

The package publishes a contract 1 provider at `@absolutejs/health/diagnostics`. It bundles the shared Doctor source scanner and uses the same rules as the Health runtime. Both CLI entry points discover the provider automatically for a direct dependency. Focus the review with `absolute doctor --health` or `absolute-doctor --health`.

## Example

```ts
import { createHealthChecker, thresholdCheck } from "@absolutejs/health";

const checker = createHealthChecker({
  defaultTimeoutMs: 1500,
  checks: [
    thresholdCheck(
      "backlog",
      () => worker.pending,
      { warn: 50, fail: 100 },
      { kind: "readiness" },
    ),
  ],
});
```

Swapping the limits makes the warning unreachable. Doctor reports a failure on that factory call. It also checks literal initial definitions, timeout ranges, freshness delays, startup grace and enabled route collisions. A repeated name in a literal array fails. To replace a check intentionally, use `checker.register(replacement)`.

## Evidence and scope

- Doctor follows supported import bindings. It never imports application code or executes probes. Findings use source locations and fixed messages. Settings, names and observed data are omitted.
- Dynamic values, computed lists and composed definitions can yield a skip. Factory arguments are reviewed independently. Runtime registration validates the actual list, including duplicate names across factories. A checker may intentionally start empty.
- Runtime probes must verify actual connectivity and results. Test readiness failures and recovery separately from liveness. Verify routing through the deployed proxy, restrict access to details and avoid secrets in probe output. HTTP checks receive timeout cancellation. Other work must cooperate with cancellation.
- The Health package tests include malformed readings under startup grace, abort propagation, intentional replacements, endpoint handling and invalid configuration.
- Run `DOCTOR_SPEC=0.44.0 bun tests/health-consumer.mjs` and repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. The consumer installs the released package, verifies valid and broken calls, checks redaction and skips, and exercises metadata-only mode and unrelated code. Set `HEALTH_SPEC` to a local tarball spec for prerelease testing.
