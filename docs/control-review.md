# Action authorization and adapter certification

Doctor 0.32 and AbsoluteJS beta.551 review direct dependencies offline. Run `absolute doctor --agency --execution --production` in an AbsoluteJS project or `absolute-doctor --agency --execution --production` in a Bun project. Use `--agent` when importing Agent subpaths. Select only installed dependencies. Use `--metadata-only` to omit the source scan.

| Selector | What to investigate |
| --- | --- |
| `--agency` | Unrestricted policies, delegation audiences, control hooks, ephemeral stores and AuthZEN endpoint credentials |
| `--execution` | Evidence and mandate verification, credential resolution, reconciliation, recovery authorization, handlers and heartbeat intervals |
| `--agent-trust` | Missing provenance, sanitizer callbacks and proof requirements at context sinks |
| `--agent-discovery` | Missing verifier when verification defaults on, publish authorization, endpoint credentials and fetch limits |
| `--agent-conformance` | Runner factories, report inputs and optional redacted evidence |

Dynamic configuration may be skipped. Check the actual production policy and storage, exercise tenant isolation and verify that credential resolution follows authorization. A static check cannot establish these runtime properties.

## Upgrade before enabling workers

Execution 0.16 and Agent 0.40 require complete evidence even when an adapter is already active. In staging, review registry inventory and rerun all scenarios in the durable execution boundary, registry, installations, adapter execution and reconciliation runtime suites. Use isolated fixtures with no live credentials. Use the runner output directly. Never fill missing results with assumed passes.

With Agent Conformance 0.16 installed directly, save a short-lived summary from the harness.

```ts
import { inspectAgentConformance } from "@absolutejs/agent-conformance";
const summary = inspectAgentConformance(reports, "execution-adapter");
await Bun.write("report.json", JSON.stringify(summary));
```

Run `absolute doctor --agent-conformance --evidence report.json` within one minute in the same private workspace. The default `selected` profile checks just the suites supplied. The adapter profile requires all five. Missing suites and failed cases are reported by catalog name. Doctor does not execute runners, trust the signer or certify an adapter.

Reissue signed evidence for each descriptor. Deactivate the adapter first if manual reactivation is required. Call `certify`, check inventory eligibility, then activate and verify tenant installations. A retained active record may become eligible immediately after certification. Drain older workers before resuming traffic. If inventory reports `required_suite_missing_or_failed`, keep the adapter disabled and rerun its suites.


Doctor 0.68 also checks [worker grants, compensation and Runtime integration](agent-review.md#runtime-and-operator-recovery-in-doctor-068) for Execution 0.17 and Agent 0.45.

## Doctor 0.73 with Agent 0.50

Use --agent-discovery and --agent-trust for direct 0.3 consumers or --agent for the umbrella. Check that publisher authority and exact endpoints are approved live. Review the offline PostgreSQL cutover and test revoked listings. Require authenticated tenant, user, agent and run evidence on privileged values. Keep external and model-derived content in the data channel. The public registry and Agents MCP 0.3 expose v2 snapshots. Always check current permissions before delegation.

## Reviewed adapter evidence in Doctor 0.74

Run `absolute-doctor --agent-reputation --agent-conformance --execution --production` for direct dependencies. Include `--agent` for the facade. The scanner checks required authority callbacks, positive age limits, gate thresholds, exception review and certificate identity. Runtime checks still have to verify the complete issuer evidence, current revocation, installation revision and score. Reports retain their oldest observed test time.

Stop older writers before cutover. Keep 0.4 ratings offline until reviewed. Rerun adapter suites against the exact deployed descriptor and replace legacy certificates before activation. Keep read-only provider lookup available during review.

## Agency 0.9 and Policy 0.6

Run `absolute-doctor --agency --policy --production` for direct dependencies or use `--agent` for Agent 0.52. Check the tenant authority, current revision callback, protected output storage and conditional journal operations. Include the MCP, A2A and WebMCP selectors for installed protocol servers. Supply stable host business keys for verified callers and operations. Runtime tests must also verify policy rotation during dispatch, disputed outcomes, independent review evidence and protected replay after restart.
