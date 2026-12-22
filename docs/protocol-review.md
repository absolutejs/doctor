# MCP, A2A and WebMCP diagnostics

With Doctor 0.33 or AbsoluteJS beta.552, select the direct dependencies you use. Run `absolute doctor --mcp --a2a --production` in AbsoluteJS or `absolute-doctor --mcp --a2a --production` in a standalone Bun project. Use `--agent` for Agent subpaths. Use `--metadata-only` separately to omit source checks.

| Selector | What Doctor checks |
| --- | --- |
| `--mcp` | Bearer verification and audience, OAuth discovery and PKCE, request headers, response limits, advertised scopes, tool and task wiring, elicitation sessions, stdio and local OAuth |
| `--a2a` | Discovery and push URLs, card interfaces matching the requested JSONRPC version, required extensions, task storage and caller keys |
| `--webmcp` | Registry policy, origins exposed during registration, same-origin action paths, passkey relying party and atomic credential updates |
| `--agents-mcp` | Agent and package registry endpoints, cache and fetch limits, and injected client methods |
| `--agent-exchange-a2a` | Caller scope, origins, preparation endpoint and separate preparation and delivery grants |

The scan reads source without executing application code. Dynamic configuration may be skipped. Check actual issuer and audience values, redirects, session routing, tool permissions, and task isolation in the deployed environment. Keep credentials out of the report and source. A production warning about shared elicitation storage matters when requests can reach different replicas.

## Check runtime behavior

Install `@absolutejs/agent-conformance` 0.16 directly. Use the harness factories for your implementation in an isolated test workspace with synthetic identities and no live credentials. The [in-memory package fixture](../tests/protocol-fixture.mjs) shows all 15 cases against the published implementations. Adapt its handlers and stores to test your own integration.

```ts
import {
  inspectAgentConformance,
  runA2aConformance,
  runMcpConformance,
  runWebMcpConformance,
} from "@absolutejs/agent-conformance";

const reports = [
  await runMcpConformance(createMcpHarness),
  await runA2aConformance(createA2aHarness),
  await runWebMcpConformance(createWebMcpHarness),
];
await Bun.write("report.json", JSON.stringify(inspectAgentConformance(reports)));
```

Within one minute, run `absolute doctor --agent-conformance --evidence report.json` in that workspace. Inspect the reported suite names. The selected profile only evaluates suites you include. Each submitted suite must be complete. The result lists failed catalog cases and omits raw errors. It cannot verify the harness identity or establish that a live deployment ran those checks.


## Protected tools in MCP 0.37 and Agent 0.43

Run `absolute-doctor --mcp --agent --production` for installed packages. Doctor 0.66 checks literal handler and stdio tool registries for explicit `execution` and requires a server `authorizeWrite` callback for side effects. It checks custom task stores for atomic claim and cancellation methods. Client limits must be positive and at most 64 MiB. A client without `authorizeTool` can discover tools only.

Treat dynamic registries as a manual review. Test cancellation before dispatch and during execution. Verify that a repeated business key cannot perform a second write after losing a response. Review the durable ledger and protected result before completing an uncertain task. Static analysis cannot verify a backend's atomicity or an authorization decision.

## A2A 0.5, WebMCP 0.4 and Agent 0.44

Run `absolute-doctor --a2a --webmcp --agent --production` for the packages installed directly. Doctor 0.67 checks client scope, approved origins, byte limits and classification callbacks. It flags missing authorization for a known write, absent HTTP effect catalogs, and missing server grants on higher-risk WebMCP actions. Older installations receive upgrade guidance.

For A2A, verify both sides independently, including the streaming route. Verify tenantId and callerId against authenticated identity. Review existing task ownership before migration. Exercise a lost completion, cancellation while working and a restart using the same business key. For WebMCP, review local handlers for external effects and require a passkey through the server for writes. Only permit local-ui for ephemeral display changes. Static checks cannot confirm what a dynamic callback does, prove a ledger is durable or attest to the caller's identity.

### Exchange rollout verification

For the 0.67 review we installed the packed A2A 0.5.0, WebMCP 0.4.0,
Agent Exchange 0.6.6 and agent-exchange-a2a 0.4.0 releases together.
The packed CLI rejected a side-effect client missing its scope and grant,
an HTTP projection without an effect catalog, and a preparation URL outside
the approved origins without its own authorization callback.

The offline integration used a temporary PostgreSQL 18 Reliability ledger,
synthetic HTTP transport and an in-memory fixture for protected results.
Recreating the client before each send produced one preparation request,
one outbound delivery and three confirmed results including receiver execution.
Changing the nonce under the same business key was rejected. Repeat this check
with the host's protected store, verified identities and real worker restart
before enabling writes. Keep a separate business key for each step.
