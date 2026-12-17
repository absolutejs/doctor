# MCP, A2A and WebMCP diagnostics

With Doctor 0.33 or AbsoluteJS beta.552, select the direct dependencies you use. Run `absolute doctor --mcp --a2a --production` in AbsoluteJS or `absolute-doctor --mcp --a2a --production` in a standalone Bun project. Use `--agent` for Agent subpaths. Use `--metadata-only` separately to omit source checks.

| Selector | What Doctor checks |
| --- | --- |
| `--mcp` | Bearer verification and audience, OAuth discovery and PKCE, request headers, response limits, advertised scopes, tool and task wiring, elicitation sessions, stdio and local OAuth |
| `--a2a` | Discovery and push URLs, card interfaces matching the requested JSONRPC version, required extensions, task storage and caller keys |
| `--webmcp` | Registry policy, origins exposed during registration, same-origin action paths, passkey relying party and atomic credential updates |
| `--agents-mcp` | Agent and package registry endpoints, cache and fetch limits, and injected client methods |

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

