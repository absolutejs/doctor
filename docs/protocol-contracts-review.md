# Agent protocols in Doctor 0.142

Run `absolute-doctor --all --production` or focus on one installed package with `--a2a`, `--agent-reputation`, `--agents-mcp`, `--mcp`, `--policy` or `--webmcp`. The [tracker](completeness.md) links the six package versions to the exact imports, methods, handlers and test fixtures. These checks target direct root imports at the listed pins. Unresolved values can require manual review.

| Package | Reviewed scope | Remaining verification |
| --- | --- | --- |
| a2a | Client scope and timeout, first matching JSON-RPC interface tenant, getTask and cancelTask identity and tenant handling | Verify authenticated ownership and task access with the remote service. |
| agent-reputation | Prior strength, issuer weights, assessment target and digest format, UTC timestamp, scores and evidence counts | Authenticate the evidence and check assessment freshness against the actual gate. |
| agents-mcp | Agent registry v2 snapshot time, evidence, signatures list, identities, HTTPS URLs, package scope and counts | Verify signatures and publisher identity before trusting a registry. |
| mcp | Tool and task call authorization, argument shape, visible callback decisions, side-effect ledger and approval expiry, budget wrapper compatibility | Exercise actual authorization, spending limits and durable execution against the service. |
| policy | COAZ mapping lengths and expressions, evaluator and verification hooks, AARP trusted origins and submit and status endpoints | Verify tokens and authorization decisions with the configured issuer and decision point. |
| webmcp | Effect catalog names, risk and effects, tool membership and read-only hints, tool schema shape and description limits | Check browser registration, schema serialization and the actual effects of each tool. |

## Interpreting results

- A2A 0.6.0 selects the first JSON-RPC interface matching the requested protocol version. An interface tenant that disagrees with the client scope fails at construction. A bound interface overrides a conflicting task tenant, which Doctor reports as a warning. An unbound interface leaves the conflicting tenant in place and the client rejects the call.
- MCP clients can perform discovery without an authorization hook. Doctor flags a tool call on a client that visibly lacks the hook. A visible side-effect decision needs a durable ledger and a current approval. Dynamic policy results require runtime review.
- COAZ mapping arrays can each have one entry or the largest number of entries in the mapping. A singleton applies to every evaluation. AARP requests must target a trusted HTTPS origin.
- WebMCP accepts a read-only hint only for a catalog action with risk R0 and exactly one effect named `read`. A tool can still require approval.

## Reproduction

Run `bun test tests/agentExecution.test.ts tests/protocol.test.ts`, then `bun run build` and `bun tests/agent-execution-consumer.mjs`. Set `DOCTOR_SPEC=0.142.0` to check the npm release. The packed fixture covers 19 new API paths and the earlier 22 Agent and AI cases. Each path has a valid, invalid and unresolved example.

The runtime fixtures call installed packages with local data and fake transports. They check A2A tenant selection and overrides, invalid reputation weights and counts, duplicate registry identities, malformed package counts, unauthorized MCP calls, explicit credit limits, inconsistent COAZ mappings, AARP origin enforcement and WebMCP hint conflicts. They do not contact external services or spend credits.

## Release verification

[Doctor 0.142.0](https://github.com/absolutejs/doctor/commit/aafca357fbd34e7ee8ccf2fe1fa48f889124d4a8) passed 568 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51914293153). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51914293137) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4592145405). The unsigned local archive, CI artifact and npm download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs passed 41 API cases including 19 new protocol paths, the local runtime checks and 15 historical protocol scenarios. Regression checks covered 27 Exchange extension API paths, 21 extension runtime fixtures, 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
