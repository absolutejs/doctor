# Secure Messaging delivery review

Run `absolute doctor --secure-messaging --production` and check the store, Federation Delivery and Exchange packages in the same project. Doctor inspects imported factories. Review dynamic values separately and verify the following in an isolated environment.

1. Pause old writers. Inventory pending frames and compare them with authoritative transport receipts. Preserve blocked entries and original expiry during cutover. Apply PostgreSQL migration 002 after 001 or provision persistent Redis with durable acknowledgements and no eviction.
2. Check that verified tenant and local device identities match the store, delivery guard and write ledger. Deny permission and restart. The denied frame must still block its conversation. Require an authorized review with the current review ID and evidence. Discard expired frames after review.
3. Classify each receiveAndHandle callback. Writes need live authorization and a protected ledger. For PostgreSQL apply MESSAGING_LEDGER_SCHEMA_SQL from the ledger subpath. Test codec context isolation, key rotation and recovery. Simulate a lost commit after success and check for one effect and the original replies. Confirm only verified results. Require fresh approval after verified no effect.
4. Simulate a lost send acknowledgement. Check durable transport deduplication and byte equality across retries. For Federation, persist the first signed envelope before dispatch and reject changed routes or bytes. Exercise concurrent journal writes with the conformance package.

Static checks cannot prove durable commits, authority, codec protection or remote deduplication. Keep audit evidence private.

## Federation 0.2

Check the Federation, HTTPS, Delivery, WebCrypto and MIMI packages with `absolute doctor --all --production`. Bind the durable inbox, outbound journal and live session directory to the verified domain, tenant and receiving device. Enforce one active lease per scope. Verify cursor fencing after a worker crash, exact redelivery and idempotent acknowledgement. Keep one-shot replay claims outside the delivery path.

Migrate peers together to HTTPS v2. Reject an empty 202, wrong batch digest, an unrecognized queue outcome or a stale advertisement. Verify certificate pins and current session authorization. Block the affected conversation on revocation, conflict or expiry and require audited review. Never release expired or conflicting entries. Test actual durable storage and peer behavior independently of the static checks.

## Secure Messaging 0.9 cutover

Stop previous writers and reconcile every legacy frame offline before adoption. Preserve the journals and exact outbox IDs. Supply lifecycle.authorize for current device permission, verifyRejoin for a fresh independently verified invitation after revocation and review for privileged decisions. Verify each legacy state against independent membership and revision history before adopting. Use durable revocation when access ends. Closing a cached conversation alone leaves durable state intact.

Claims never time out. Stop the former worker, drain its outstanding writes and reconcile its side effects before reviewing the exact claim with evidence and confirmation that the worker stopped. Keep ambiguous sends and membership updates ordered for review. Expired or obsolete application frames may be automatically discarded with a recorded reason only before the first send attempt. Doctor checks the callback shape. Test actual revocation, competing clients, journal durability and crash recovery on the host.

## Secure Messaging 0.10 device enrollment

Start with a verified roster and an empty package pool. Apply migrations/enrollment.sql from PostgreSQL adapter 0.5 after the original two migrations. Preserve older journal records and investigate every pending frame before cutover. A pre-0.10 frame has no authoritative enrollment binding. Never synthesize one or replay a consumed package.

Use createMessagingDirectory with a host-verified tenant and actor, current authority callbacks and a durable shared store. Keep enrollment and revocation administrative. Require a positive enrollmentRevision at the client, invitation and recovery boundaries. Do not expose authority callbacks, the store, signing material or local device handles through browser-controlled configuration. Keep synthetic storage and syntheticDirectory confined to tests.

Exercise simultaneous claims through independent connections. Only one should receive the package. Stop the worker after consumption, inspect the approval ID, and verify that a second worker cannot reclaim the package. Test revocation during pending work and require removal or reviewed recovery before resuming applications. Check each lost device against its exact revoked credential. Re-enrollment requires fresh credentials and a higher revision. Doctor can inspect static wiring. Test host identity, actual durability, permission changes and provider verification independently.

## Secure Transfer 0.4

Doctor checks the client for scoped device authorization, protected attachment state and resumable source verification. It flags synthetic storage in production and checks literal PostgreSQL durability settings, local roots, S3 clients and Web Crypto receipt key configuration. Dynamic settings still require host review.

Stop old writers before installing the attachment ledger. Review and adopt verified descriptors offline, restart incomplete uploads with fresh transfer IDs and retain completed protected receipts for authorized retries. Test membership revocation during a download and verify that the sink never publishes staged bytes after access ends. Verify the live permissions and tenant separation of each storage backend separately.

## Secure Transfer 0.5 capacity

Doctor checks the current writer recovery callback, explicit offline review, positive tenant and user limits, inactivity timeout and cleanup lease. It rejects user limits above tenant limits and obsolete production storage adapters. Check the mounted volume or conditional deletion behavior independently. Doctor cannot certify a live backend, reconcile inventory or confirm that a worker stopped. Schedule cleanup per tenant and storage namespace, review outstanding writers and monitor both usage counters. See the [cutover procedure](https://github.com/absolutejs/secure-transfer/blob/1f39ef609f5592ec7bf51592c0af9cc4b4e94203/README.md#migration-to-05).

## Secure Messaging 0.11

Doctor checks literal recovery settings and the continuity API. Verify database separation, tenant isolation and the live external continuity check operationally. Stop writers and reconcile revocations, consumed IDs and each active record before offline adoption. After authority loss, block access until independent evidence establishes continuity. Missing history requires fresh enrollment and invitations in a clean scope.

## Optional PostgreSQL checkpoints

With secure-messaging-postgres 0.5.2, Doctor checks provisioning, checkpoint storage and enrollment factories for pinned, distinct cluster IDs where visible, durable compare-and-set, bounded scans and both verification callbacks. Dynamic values need runtime review. Doctor never connects to either cluster. Confirm independent recovery domains, initialize each tenant offline and exercise the adapter restore drill before cutover.
