# Agent diagnostics

Use standalone Doctor 0.72 or a framework CLI with that engine. Select the package your app imports directly. The Agent selector covers the root and its runtime, memory, control, inbox, sandbox, MCP and A2A subpaths. Use the corresponding direct selectors for standalone packages. Run `absolute doctor --all --production` for a mixed app. The standalone CLI accepts the same flags.

| Selection | What Doctor checks |
| --- | --- |
| `--ai` | Existing [model provider, request preflight and stream checks](ai-review.md). |
| `--agent` | Component names, capability names, instances and production coverage in literal stacks. A partial stack warns in production. |
| `--agent-runtime` | Store, driver and effect callbacks, worker polling, leases and per-claim step counts. Run starts check actor and descriptor pins, goals and nonnegative safe integer budgets. A zero limit is meaningful. An empty budget leaves the run without a total limit even when each claim has a step limit. |
| `--agent-memory` | Authorization, validation hooks, storage and retention. A maximum TTL still allows writes without expiration unless expiration is required. |
| `--agent-sandbox` | Trusted grant and run scope, live revocation, spend and projection callbacks, recovery storage, registered adapters and Linux limits. |
| `--agent-control` | Operator authorization and scoped mutation callbacks for control, console and playground. |
| `--agent-inbox` | Inbox 0.5 scope, durable storage, codec, verifier registry, body cap, Runtime handoff and review callbacks. |
| `--mcp` | Caller authorization, endpoint details, tool registry handlers and schemas, Agency and commerce wiring, task ownership and storage. |
| `--a2a` | Task store, sender, authorization, JSONRPC 1.0 interface and advertised push or extended card support. |

The scanner uses the shared source graph without importing application code. It follows simple literal registries and single unconditional returns. Spreads, computed keys, large lists and dynamic callbacks can require manual review. Production warnings identify known memory stores, unconditional approvals and constant task authorization keys. A callback's presence cannot establish tenant isolation or a working policy. Verify storage across restarts, cancellation, tool permissions and cross-tenant denial in application tests.

## Readiness evidence

Agent 0.39 reuses the evaluator behind `stack.readiness()`. Run the following only in trusted application code. Readiness hooks can contact live services and can throw. Use a new file in a private directory for each run.

```ts
import { inspectAgentReadiness } from "@absolutejs/agent";
import { writeFile } from "node:fs/promises";

const report = await inspectAgentReadiness(stack);
await writeFile("agent.json", JSON.stringify(report), { flag: "wx", mode: 0o600 });
```

Run `absolute doctor --agent --evidence agent.json` within one minute. Missing or failed capabilities fail. Capabilities present without a passing hook warn. One passing hook per capability is enough. Reports contain fixed capability labels and timing metadata. Doctor treats the snapshot as an operator assertion. Keep it under 4 KiB and remove it after review.

Run `bun tests/agent-consumer.mjs` after building Doctor. The fixture installs the packaged CLI and published dependencies, exercises direct and umbrella imports, and generates readiness snapshots using real Agent components. Set `ABSOLUTE_SPEC` to test the framework CLI.

### Runtime and operator recovery in Doctor 0.72

Run `absolute-doctor --agent-runtime --agent-control --execution --production` or select `--agent` for facade imports. Runtime 0.4 requires driverSpend and a durable submit, lookup and cancel executor. Agent Control 0.8 requires authorizeMutation on all live handlers. Read-only simulations need no write grant. Execution 0.17 requires authorizeDispatch on workers, queue handlers and compensation. Upgrade Agent to 0.45 for these contracts.

Doctor inspects visible wiring. Verify the host separately with a stopped worker, a revoked operator and a lost completion. Confirm one provider call, no automatic compensation after expiry and operator evidence tied to the original attempt. Test durable Billing with the same per-step run ID across approved AI calls.

Install one shared Runtime 0.4 peer with Agent and Execution 0.17.1 or newer in 0.17. Two physical copies can cause a confirmed cancellation to remain in review even at the same version. Doctor compares installed paths when those dependencies are visible.

### Sandbox 0.3 and Agent 0.46

Use standalone Doctor 0.69 with `--agent-sandbox --production` or `--agent --production` for facade imports. Earlier versions receive a migration warning. Visible calls are checked for trusted scope fields, verifyGrant, authorize, checkActive, resolveCredential, project and custom verifyIsolation callbacks. Production applications should use PostgreSQL with protected results. Synthetic transports and in-memory stores belong in tests. The Linux checks cover image digests, supervisor labels, process limits and workspace paths. Doctor also inspects visible execute calls for repeated capability IDs, invalid use budgets, wildcard HTTP origins and obsolete process options.

Doctor does not run adapters, contact providers, verify signatures or prove that your host policies are correct. Before rollout run the [Sandbox integration tests](https://github.com/absolutejs/agent-modules/tree/main/sandbox) against a staging database and disposable containers. Verify canceled grants stop dispatch, confirmed output survives a lost completion, reviewed non-application requires a new authorization, and nested paid calls share the original permit. Reconcile historical operations under supervision.

### Sandbox 0.4 and Agent 0.47

Doctor 0.70 checks managed backend selection, pinned images and kernels,
workspace budgets, concurrency and cleanup intervals. Use the standalone
--agent-sandbox --host probe on each supervisor. Require an actual identity
probe after provisioning. A dry run does not establish readiness.

### Agent Memory 0.3 and Agent 0.48

Use Doctor 0.71 with --agent-memory --production or --agent --production.
The scanner checks ownership callbacks, the request epoch, durable mode,
codec wiring, validation and TTL. Indexed deployments also need a versioned
destination, projection, delivery and administrative sync permissions.
No application callbacks execute during these source checks. Verify actual
ciphertext protection, operator privileges, subject attribution, retention and
receiver high-water marks separately. Test erasure through the live index.

For existing PostgreSQL journals use Agent 0.48.1 or later. Version 0.48.0
reused a migration ID. The corrected runner validates known prior checksums
and records the v3 schema separately. Never rewrite a checksum to force an
upgrade. Complete the reviewed offline import before opening traffic.

## Inbox 0.5 and Agent 0.49

Run `absolute-doctor --agent-inbox --production` or `--agent` for the umbrella dependency. Supply verified actor scope, live permissions, protected storage and a Runtime bridge or independent completion evidence. Review uncertain claims using independent host evidence. Static checks cannot establish the truth of a callback or confirm a database cutover. Stop existing workers, verify the old journal, quarantine historical event IDs offline and test expiry sweeps before resuming.
