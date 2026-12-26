# Billing, Blob, Compliance, Consent and Compute in Doctor 0.144

Run `absolute-doctor --all --production` or select one installed package with `--billing`, `--blob`, `--compliance`, `--consent` or `--compute`. The [tracker](completeness.md) links each pin to its handler and tests. This review covers 17 direct root exports and 12 returned methods. Compliance, Consent and Compute still run their installed providers, so a single mistake can produce both a source finding and a provider finding. Use the source location to identify the call.

## Billing 0.27.0

Use trimmed plan names, tenant identifiers, dimension keys and labels of 1–512 UTF-16 code units without control characters or unpaired surrogates. Keep plan metadata values as strings. These checks extend the [invoice checks](../src/invoice.ts) for currency, periods, usage and pricing.

For `readProviderBalances`, supply the provider's expected credential fields. Empty credentials can represent unconfigured providers. Doctor checks field types without displaying the values. The Brave and Pinecone checks cover host-reported snapshots. Use nonnegative whole counts, keep remaining queries within the reported quota, and distinguish a nullable provider token cap from an application budget. Doctor checks snapshot consistency before display. Verify freshness, live balances and final invoice totals separately.

## Blob 0.10.2

Use relative keys without empty segments, dot segments, backslashes or NUL characters. Set a nonnegative safe integer byte limit. A literal string is measured as UTF-8, so `é` needs two bytes. For streamed bodies, enforce the limit while reading. Range checks warn when the parser ignores a header or when the requested range is unsatisfiable. An end beyond the last byte is valid when the start is in bounds. Confirm actual object sizes and provider access with the storage backend.

## Compliance 0.14.0

Match each classification ID to its registry key. Use a nonnegative integer retention period or global Infinity. Tenant overrides can change retention, residency and erasure exemption only for declared classifications.

Supply the messaging ledger's append, latest and history operations. Use the same program, purpose, recipient, transport and optional tenant for grants, revocations and decisions. Evidence needs a source and a nonnegative timestamp no later than the current time. A dispatch policy needs a decision callback. Review fallback transports independently. For notification preferences, supply a transactional store, resolver and verifier. Record the event identity, evidence, timestamp, channel and destination. Grants and denials need an owner and purpose. Clearing a block needs a block reference. Adoption also needs a review identifier. Verify evidence authenticity, data retention and atomic writes with the real services.

## Consent 0.3.1

Declare distinct, trimmed categories. Keep Global Privacy Control (GPC) and opt-out lists within those categories. Region rules require normalized country codes. An opt-out region needs a known source and country. Choice keys must exist in the originating store and values must be boolean. Remote decisions need a timestamp and their choices must agree with any accept-all or reject-all provenance. Check browser GPC, actual storage migrations, clock behavior and revocation cleanup separately. These checks assess package inputs and cannot establish legal compliance.

## Compute 0.13.1

Use a file URL and task function. Doctor leaves unresolved URLs such as `import.meta.url` for runtime review. Check process and worker budgets, queue limits, timers, foreground reserves and reply sizes. Binary calls, streams, shared memory and process limits require process isolation. Use a delegated absolute cgroup path and provide at least one resource control for process limits.

Binary budgets range from 1 to 64 MiB. A per-call budget cannot exceed the pool ceiling. Stream chunks must fit the effective budget, which defaults to 1 MiB without a configured ceiling or override. Leave transfer lists empty on process pools. Verify actual worker capacity, buffer types, cgroup delegation and execution on the deployment host.

## Reproduction

Run `bun test tests/agentExecution.test.ts tests/reviews.test.ts`, then `bun run build` and `bun tests/platform-consumer.mjs`. Set `DOCTOR_SPEC=0.144.0` to repeat against npm. The consumer runs each focused production CLI, tests valid, invalid and unresolved calls, and runs [local runtime fixtures](../tests/platform-runtime.mjs). It uses synthetic usage, memory stores and pre-dispatch Compute checks. It does not query provider accounts, send notifications or submit a worker job. Run `bun tests/census-runtime-consumer.mjs` for provider coexistence checks.

## Release verification

[Doctor 0.144.0](https://github.com/absolutejs/doctor/commit/cb40aa5a97e59984b79deb395d266a405c85897a) passed 630 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51918499883). The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51918499970) rebuilt the package and attached [signed provenance](https://search.sigstore.dev/?logIndex=4592336770). The unsigned local archive, CI artifact and public npm download matched byte for byte. The verified SHA-512 digest is in [coverage.json](coverage.json).

Fresh installs passed all five focused CLI and runtime fixtures, 29 platform API cases, 74 earlier API cases, 14 installed providers and historical consumer tests. The combined process stopped before reporting the final two suites. Both passed on a separate run covering 265 manifests, 459 broken calls, four CLIs, 1,167 peer outcomes, 145 import pairs and 39 method pairs.
