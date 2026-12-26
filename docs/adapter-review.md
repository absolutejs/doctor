# Adapter configuration review

Doctor 0.131 adds checks for direct calls to the storage, meeting and
worker factories below. The [review tracker](reviews.md) records the
package versions and tests. Use the package name as the selector, for
example `absolute-doctor --audit-postgres --audit-s3 --production`.
A skip calls for checking a dynamic value in the host. A factory discovery
result can appear alongside a failed options check. Review both.

## Storage and workers

| Package | Local finding | Host verification |
| --- | --- | --- |
| audit-postgres | Pass a SQL tag as `sql` or a Drizzle database as `db`. SQL table names accept a leading letter or underscore and at most 53 identifier characters. | Check tag support for unsafe identifiers, migrations and durable writes. |
| audit-s3 | Supply a put callback and positive batch limits. Zero disables periodic flushing. | Test final flush, failed writes and object retention. |
| errors-postgres | Pass a SQL tag or a wrapped Drizzle database to the corresponding factory. | Verify schema and issue grouping after restart. |
| vulnerabilities-postgres | The SQL constructor takes an options object. The Drizzle constructor takes the database directly. | Check migrations and transaction support. |
| vulnerabilities-worker | Supply a worker ID, adapters, history, leases and stores. Use positive intervals and nonnegative retries. Choose one inventory source. | Check lease renewal, freshness and persistence after failures. |
| queue-postgres | Supply jobs plus a connection string or the matching client. The Neon entry uses a pool. | Verify job codecs, schema, claim fencing and recovery. |
| queue-redis | Supply a command client. Check the configured key prefix. | Test command compatibility and queue isolation. |
| crm | Postgres stores require a query callback. Keep jobs and changes in distinct tables. | Test migration, token protection and queue retries. |
| rag-pinecone | Supply a Pinecone vector configuration with positive dimensions and either a client or an index name. | Verify the credential source, namespace and actual index shape. |
| rag-postgres | Check dimensions, lexical mode and index type. | Verify connection selection, pgvector and migrations. |
| rag-sqlite | Check dimensions and explicit database paths. | Verify persistence, native extension loading and filesystem access. |

## Meetings and integrations

| Package | Local finding | Host verification |
| --- | --- | --- |
| meeting | Pass PCM and a format with a positive sample rate to the buffer factory. | Confirm channel count, encoding and frame timing. |
| meeting-discord | Supply a guild ID and token or client. Check readiness and departure timers. | Verify permissions and channel selection. |
| meeting-recall | Supply a WebSocket URL and API key or client. Output media conflicts with automatic audio output. | Verify endpoint access, workspace region and meeting consent. |
| commerce-machines | Owned IDs must be nonblank strings. An empty list is valid. | Confirm the registry resolves each intended provider. |
| dataset-sec-edgar | Check user agent, optional fetch callback and positive filing and timeout limits. | Confirm the contact identity and request policy. |
| rules | Pass an array to the memory store. Production use warns about process-local state. | Exercise restart and persistence behavior. |
| onchain | The local adapter simulates ownership and warns in production. | Keep simulated data separate from live records. |
| onchain-base | Version 0.0.4 has unimplemented wallet, attestation and mint operations. The warning applies even with credentials configured. | Verify the required operations before selecting a live backend. |
| chat-slack and git | In production check durable linked resolution and both credential callbacks on explicit resolver objects. | Verify scope and revocation against the authenticated account. |
| esign | Pass a scoped resolver, owner reference, provider and factory. | Verify the credential matches the intended owner and binding. |
| documents | Local extractors require explicit local trust. | Check that local work stays local. Route paid extraction through the managed gateway. |
| secure-messaging-store-conformance | Supply a store factory or the callbacks for lost acknowledgement and authoritative recovery. | Run the suite against an isolated store. Doctor never executes the drill. |
| sync-expo | Check protected local storage and managed bridge authorization. | Test navigation cancellation and native session identity. |
| sync-pack-utils | The Postgres scoped store needs a transaction callback. | Confirm rollback of a partially completed operation. |
| sync-pubsub | Supply the subscription and message processor. Check the optional error callback. | Exercise redelivery and shutdown with in-flight messages. |
| isolated-jsc | Focus the selector to probe the native backend. A missing library warns and leaves the Worker fallback available. | Verify the selected backend in the deployment environment. |

## Private readiness reports

- For Artifacts, run `absolute-doctor --artifacts --evidence report.json`.
  Contract 2 requires protected storage, Agency authority and zero pending
  or cleanup items. Review managed stores and durable authority separately.
- For Stock Images, run `absolute-doctor --stock-images --evidence report.json`.
  Contract 1 requires protection and zero pending or quarantined items.
  Check Pexels and Unsplash separately with their package selectors.
  Remove synthetic providers from production and verify single-attempt
  handling before enabling a remote provider.

Use a fresh private report from the intended scope. A valid shape and
timestamp cannot establish the producer's identity or actual delivery.

## Reproducing the review

Build Doctor and run `bun tests/adapters-consumer.mjs`. It installs the
pinned packages and compares pairs of source findings, including expected
warnings and skips. It also checks metadata-only and unrelated selections
and probes Isolated JSC. This fixture isolates source results from unrelated
peer requirements. For the report checks run `bun tests/artifacts-consumer.mjs`
and `bun tests/stock-consumer.mjs`. The tests use synthetic data.
