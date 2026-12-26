# Agents and AI diagnostics in Doctor 0.139

Run `absolute-doctor --all --production` in the consumer project. The [completion tracker](completeness.md) counts each of these eight packages separately. The new checks target direct imports at the versions below. Other versions keep their existing diagnostics. Dynamic options may need manual review.

| Package | What Doctor checks | What still needs verification |
| --- | --- | --- |
| agency 0.9.2 | Delegation store callbacks, root and child identity fields, visible audience mismatches, scope lists, spend units, parent placement and depth zero | The authority must compare child permissions and expiry with the stored parent and enforce revocation. |
| execution 0.18.0 | Runtime executor store durability flag, get, enqueue, updateDispatch, authorization callback and polling interval | Test durable dispatch and recovery across restarts. |
| agent 0.53.0 | Stack component names, simple readiness returns and lookups against a visible component list | Run readiness checks on actual component instances. |
| agent-control 0.8.1 | Playground adapter catalog, plan and execute callbacks, plan store, authorization hooks and positive plan lifetime | Confirm operator permissions, mutation approval and ledger behavior. |
| agent-runtime 0.4.0 | Runtime lease ceiling of 2,147,483,647 ms, step limits, clock, ID and driver spend callbacks | Verify lease renewal, recovery and budget enforcement with real storage. |
| agent-sandbox 0.4.0 | Capability ID and action kind agreement, request ID, HTTP origin, method and path boundaries | Run the package policy for headers, bodies, filesystem and process permissions. |
| ai 0.15.3 | Tool loop model name, turn and token limits, duplicate registrations, streaming selection and stop lists | Confirm provider support, tool schemas, execution policy and actual token usage. |
| ai-gateway 0.7.0 | Price identifiers, provider key format and a grant window longer than 60 seconds alongside existing model and pricing checks | Verify the account, price approval, database and provider receipts. |

## Reproduction

Run `bun test tests/agentExecution.test.ts`, then `bun run build` and `bun tests/agent-execution-consumer.mjs`. To repeat this historical fixture with `DOCTOR_SPEC=0.139.0`, use the 0.139.0 release commit. The current fixture also covers the [six additional agent packages](agent-contracts-review.md).

The consumer scans valid, broken and dynamic examples for 13 APIs. Independently it exercises in-memory delegation, rejected scope expansion, revocation, component lookup, executor and runtime guards, unauthorized playground access, sandbox path boundaries and gateway rejection. A synthetic zero-cost provider drives a two-turn AI loop and a single read-only tool invocation. The gateway rejects a short grant before accessing storage. No paid requests or production mutations are made.

## Release verification

[Doctor 0.139.0](https://github.com/absolutejs/doctor/commit/1b75d812c011ed2df5c1c2b9f94628c0e455b0b3) passed 508 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51907922464). The [trusted npm publisher](https://github.com/absolutejs/doctor/actions/runs/51907922479) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4591874660). The unsigned local tarball, CI artifact and npm download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs of 0.139.0 passed the 13 API cases and offline runtime guards above. Regression checks covered 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
