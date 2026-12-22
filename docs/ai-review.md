# AI diagnostics

Use AI 0.15.1 with Doctor 0.65. For the framework CLI check the bundled Doctor version. Run `absolute doctor --ai --production` or `absolute-doctor --ai --production` in a project with AI installed directly.

## Offline review

Doctor reads the published AI manifest and factory declarations without loading the application. It checks 44 combinations of factories and public import paths including Anthropic, Gemini, OpenAI, Responses, OpenRouter, compatible providers, Ollama and OAuth credentials. A direct API key must be nonblank and free of whitespace. Factories supporting a token callback can use that instead. A dynamic value produces a skip. A missing referenced environment key produces a warning without revealing its name or value. Presence does not establish access.

Compatible endpoints need an explicit base URL. Ollama can use its default without credentials. Doctor checks literal HTTP(S) URLs for embedded credentials and fragments. Production warns about plaintext connections beyond local loopback. Review the destination before sending data.

## Request preflight

Run this explicitly in trusted application code. The capacity hooks can send data to providers and consume quota. Use synthetic messages and only approved routes.

```ts
import { inspectAIReadiness } from "@absolutejs/ai";

import { withSpendRun } from "@absolutejs/billing/spend";

const report = await withSpendRun(policy, () =>
  inspectAIReadiness(provider, params, { recovery }),
);
await Bun.write("ai.json", JSON.stringify(report));
```

Use the actual router, provider stream parameters and optional fallback policy. The helper reuses the runtime's fallback ordering, strict schema preparation and input capacity calculation. It verifies tool names, required fields and named or required tool choice. Each distinct route checks its own input and reserved output budget. A failure identifies the first affected route by position. A partial count means hosted content is outside the measured budget. An unavailable result can mean the route lacks capacity hooks. The helper never generates a response or invokes tools.

## Observe generation

Use the existing request path and replace `streamWithProviderFallback(options)` with `observeAIStream(options, record)` from AI. Forward each chunk normally. Save the report from the callback separately and wait for persistence before reading it. This wraps the existing fallback iterator, including its rule against replay after any output. It adds no generation request. A full stream with a terminal chunk passes. Fallback success warns and includes elapsed milliseconds and attempt count. Early consumption, cancellation and errors fail. This measures stream completion independently of response quality.

Run `absolute doctor --ai --evidence ai.json` for either report. Keep the file private, under 4 KiB and less than one minute old. Treat local reports as operator-supplied snapshots. They contain no messages, tool inputs, model IDs, token values or raw errors.

## Verification

Run `bun tests/ai-consumer.mjs` in Doctor for packaged imports, source findings and evidence. Set `ABSOLUTE_SPEC` to exercise the framework CLI. The AI suite covers independent limits, unavailable routes, cancellation, partial counting and interrupted streams.

Review [mandatory provider spend admission](payments-review.md#provider-spend-admission-in-billing-027) with the host Billing policy before enabling paid routes.

## Tool execution and recovery

Doctor inspects direct tool registries in aiChat, generateAIWithTools, streamAIWithTools, streamAI and streamAIToSSE. Declare execution on every tool. Only read-only tools can use codeModeTool or untrusted wrappers. Side effects require a handler, authorize callback and durable ledger. When using createPostgresToolLedger, provide tenant and account, a transaction runner and a protected result store with save and load. The optional leaseMs range is 1,000 through 3,600,000.

Dynamic definitions need runtime review. A static check cannot establish that a handler is read-only, that an operator is authorized or that storage is durable. Exercise simultaneous submissions and simulate a crash after dispatch. Verify that the same business key cannot repeat an uncertain action. Before confirming a result or approving a fresh attempt after verified no effect, fence the earlier worker and record evidence. See the [AI migration guide](https://github.com/absolutejs/ai#migrating-to-015) for the schema and grant contract.

### Release checks

The installed Doctor 0.65.0 CLI and AI 0.15.1 package were exercised together in an isolated Bun consumer. Doctor rejected a missing authorizer in aiChat, unclassified tools in generateAIWithTools, streamAI and streamAIToSSE, and a result store missing save. A classified read in streamAIWithTools passed. The CLI was run with `absolute-doctor --package @absolutejs/ai --json`.

The [AI regression suite](https://github.com/absolutejs/ai/tree/a914a697ce5969d8330b9d40d49cc501f73714ea/test) covers cancellation during a pending SSE read and a loopback WebSocket disconnect with queued work. The [ledger fixture](https://github.com/absolutejs/ai/blob/a914a697ce5969d8330b9d40d49cc501f73714ea/scripts/verifyTools.ts) exercises concurrent admission, result integrity and reviewed recovery on PGlite and PostgreSQL. These offline checks use synthetic tools. Hosts must verify their own grants, result store and downstream idempotency.
