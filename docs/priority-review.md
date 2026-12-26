# Doctor 0.134 priority audits

The [queue](completeness.md) links each package's setup function, client
methods and tests. These 15 audits extend the [first six](integration-depth.md).
The [scope records](completeness.json) pin exact imports and client methods.
A version or registration change reopens the affected audit.

Run `absolute-doctor --calendar --production` in an application, replacing
the selector with the package under review. A visible contradiction fails.
A production warning calls for a policy decision. A skip calls for host
evidence, including values that come from external services. Doctor follows
recognized imports and simple factory bindings. Runtime wrappers, mutations,
large lists and destructured calls can prevent a check.

## External services

**Arazzo** — Use HTTPS without credentials for discovery. HTTP is accepted
on localhost and 127.0.0.1. Set positive byte and time limits. Each projected
action needs a distinct operation ID, workflow ID and path, and an object input
schema with properties. Give each OAuth scope a separate key and a string
description. The projection fixture checks the document-wide OpenAPI security
requirement. Provide an operation executor, authorization callback and a positive
step limit. An explicit unreviewed bypass warns in production. The host owns
authorization decisions and side effects. Parsing, compiling and expression
evaluation are document-level operations covered by the package validator.

**Attach** — Use provider credentials appropriate to the selected source.
Supply dotted lowercase extensions and limit bytes. Use HTTPS destinations or
root-relative paths for downloads and scripts. Review credential forwarding and
pin integrity when loading immutable scripts from external origins. The fixture
checks script reuse and download options with a fake DOM and fetch. Confirm
redirects, provider consent and file content in the browser. MIME lookup and
cancellation classification have no persistent settings.

**Audience Audiense** — Register the source under its provider ID. Supply the
OAuth credentials, optional base URL, clock and fetch function. Set a default
baseline for affinity comparisons or pass a nonblank baseline in each reference's
metadata. An explicit override wins. The test exercises both paths using fake
token and report responses. Overlap needs two references. Listing audiences
takes no input. Confirm report ownership and access with the provider.

**Audit Elysia** — Register the audit plugin before the routes you intend to
observe. Use an append-capable sink, an actor resolver, and a dedicated request
ID header or null. Avoid copying authorization or cookies into audit records.
Use narrowly scoped exclusions. When correlation is enabled, verify a span is
active when the after-response hook runs. The test handles an in-process Elysia
request with a synthetic OpenTelemetry context and verifies one redacted audit
entry with the expected trace ID. Verify middleware order, redaction and sink
durability for the application itself.

**Calendar** — Use a stable UUID key, a title and a real date for publication.
Keep the same single-event policy through a sync series. A page token can
accompany a sync token. Time filters cannot. Use ordered RFC3339 timestamps
with offsets and 1–2500 results. Save the next sync token after the final page.
Use an HTTPS watch callback without a fragment, an independent channel secret
and a 60–604800 second lease. Persist the returned resource ID, renew before
expiry and stop the old channel with the matching pair. The injected Google
transport covers list, watch and stop. The host schedules renewals and verifies
incoming callbacks. Date formatting and response normalization are pure helpers.

## Commerce

**Commerce Operations** — Check adapter IDs and absolute endpoint URLs before
registration. Use positive integral tender amounts that cover the total in
cents. Specify retail, quote and deposit durations in minutes. The fixture
registers a delivery adapter by ID, dispatches to an injected transport and
checks change and quote expiry. Reconcile actual deliveries and register each
adapter under the intended tenant. Pricing, configuration identities, barcode
normalization and shop-floor transitions depend on business inputs.

**Commerce Wishes** — Pass the original webhook body, signature header and
signing key. Re-serializing parsed JSON can invalidate a signature. The static
check always leaves verification and reconciliation to the application.
Tokenized checkout requires USD, nonnegative cents, tax and shipping totals,
a payment token and a stable idempotency key. Refunds require a transaction ID
and a distinct retry key. Match sale and decline lookups to the expected order
reference and amount. The fixture verifies a synthetic signature, rejects a
changed body and tests matching and mismatched payment reports. A parsed
response alone cannot establish settlement.

## Analytics and user interfaces

**Insights** — Provide a Drizzle database and a browser tracker with consent
and transport callbacks. Use scalar properties and a complete storage interface
or null. The test creates the service with Drizzle's mock and revokes consent
after queuing an event. It verifies that only a new event after renewed consent
is delivered. Database migrations, event deduplication and actual user consent
remain host checks. Reporting queries need application data.

**Performance** — Collapse identifiers with regular expressions and a nonblank
placeholder. Check the route cardinality on real traffic. Supply a bounded
rollup interval, nonnegative warmup and functions in the additional task list.
The fixture normalizes a route and stops a scheduled rollup before any query.
Run rollups on the intended host and verify transport delivery. Histogram and
dashboard functions consume measured data.

**Product Analytics** — Declare each event/version pair once. Match payload
names, required fields, primitive types, allowed strings and numeric or string
length limits. The reader recognizes literal catalogs and calls to the imported
`defineTrackingCatalog`. A runtime-built catalog needs independent review.
The fixture compares version and field behavior with `validateTrackingEvent`.
Confirm actual retention, consent and event delivery separately. Attribution,
experiments and cohort calculations depend on collected events.

**Search** — Supply a service endpoint, a named robots policy, bounded reader
limits and exact allowed redirect origins. For direct reads and maps, review
overrides for resource fetching, rendering and cancellation. Browser mode needs
a renderer. Keep fallbacks isolated. The test denies access via the supplied
robots callbacks and checks that neither reader invokes the transport. Verify
DNS, redirects and browser isolation in the deployment. Extraction, scoring
and evidence helpers operate on individual inputs.

**Support** — Use a Drizzle database, a change callback when needed and sensible
response and purge windows. Apply requester projections to complete tickets and
messages before returning them. The fixture verifies that internal notes,
diagnostic notes and commit identifiers are removed from requester views without
changing the original ticket. Confirm access control, schema migrations and the
actual serialized response. Database row converters do not authorize access.

**Tour** — Use nonblank controller and registry namespaces. Register named
functions, validate bulk registrations and unregister handlers on teardown.
Supply start and stop methods on the controller and register, registerAll and
resolve methods on custom registries. The Vue fixture exercises activation,
condition lookup and cleanup. Verify mounted elements, router transitions,
timers and replay behavior in the application.

## Defensive evidence

**Vulnerabilities** — Supply a feed adapter and load/save store with a stated
freshness window. Recorded feeds also require append/list history. In-memory
snapshots warn in production. Review the report scope, offline and committed
flags, time budgets, severity policy and evidence inputs. Use independently
trusted verification keys before accepting bundles. The fixture saves a
synthetic snapshot without running a scanner. Host inventory, SBOM generation,
report contents, signing authority, transparency and publication are separate
operational checks. Doctor does not publish evidence or establish authenticity
from a configuration object.

**Vulnerabilities Witness** — Use persistent storage. Initialize the schema with
the Bun SQL handle before using the store or confirm that migrations already
ran. Use ISO timestamps and a positive maximum key age. Preserve the transition
history when persisting rotated state. The fixture checks SQL call order with a
recording double and round-trips a temporary signing state after rotation.
Doctor cannot infer a migration in another process. Check the real database,
backup recovery, key custody and trust policy independently.

## Verification

Run these from the repository root. The consumer scripts install pinned
packages in disposable projects. The [runtime exercises](../tests/fixtures/priority.mjs)
use local inputs and test doubles, without provider credentials.

```sh
bun run build
bun test tests/integrations.test.ts tests/reviews.test.ts
bun tests/integrations-consumer.mjs
bun tests/priority-consumer.mjs
bun tests/integration-contracts.mjs
bun tests/integration-peers.mjs
```

The [source fixtures](../tests/integrationCases.ts) compare valid and broken
calls. The [additional rules](../src/integrationCalls.ts) cover positional
arguments and client methods alongside the setup functions linked in the tracker.
The [published export inventory](integration-exports.json) also includes pure
helpers, constructors and paths needing separate host review.

## Release verification for 0.134.0

The [release commit](https://github.com/absolutejs/doctor/commit/4b54a5bfa366bc7bac6f712aeef306e8b40a97b2)
passed 364 local tests and [Linux, macOS and Windows CI](https://github.com/absolutejs/doctor/actions/runs/51892457445).
The [publish workflow](https://github.com/absolutejs/doctor/actions/runs/51892457455)
rebuilt the package and published with [signed provenance](https://search.sigstore.dev/?logIndex=4591141339).
The local build, CI artifact and [npm tarball](https://www.npmjs.com/package/@absolutejs/doctor/v/0.134.0)
matched byte for byte. The Doctor entry in [coverage.json](coverage.json)
records the verified SHA-512 integrity value.

With `DOCTOR_SPEC=0.134.0`, the consumer tests verified 115 import pairs,
14 client method pairs and 61 manifests. The offline exercises passed for
the 15 packages here and the earlier six. Doctor also reported all 294
expected peer outcomes across 42 packages. The local registration test
resolved all 45 methods across the 21 audited packages. Its scope is
separate from the 14 paired behavior checks in the installed consumer.
