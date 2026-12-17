# Agent diagnostics

Use Doctor 0.30 or AbsoluteJS 0.20.0-beta.549. Select the package your app imports directly. The Agent selector covers the root and its runtime, memory, control, inbox, sandbox, MCP and A2A subpaths. Use the corresponding direct selectors for standalone packages. Run `absolute doctor --all --production` for a mixed app. The standalone CLI accepts the same flags.

| Selection | What Doctor checks |
| --- | --- |
| `--ai` | Existing [model provider, request preflight and stream checks](ai-review.md). |
| `--agent` | Component names, capability names, instances and production coverage in literal stacks. A partial stack warns in production. |
| `--agent-runtime` | Store, driver and effect callbacks, worker polling, leases and per-claim step counts. Run starts check actor and descriptor pins, goals and nonnegative safe integer budgets. A zero limit is meaningful. An empty budget leaves the run without a total limit even when each claim has a step limit. |
| `--agent-memory` | Authorization, validation hooks, storage and retention. A maximum TTL still allows writes without expiration unless expiration is required. |
| `--agent-sandbox` | Grant verification, credential resolution, operation storage and registered action executors. |
| `--agent-control` | Operator authorization, control plane and operation store. |
| `--agent-inbox` | Event verifiers, storage and payload size. |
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
