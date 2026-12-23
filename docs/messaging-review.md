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
