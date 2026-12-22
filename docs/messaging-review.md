# Secure Messaging delivery review

Run `absolute doctor --secure-messaging --production` and check the store, Federation Delivery and Exchange packages in the same project. Doctor inspects imported factories. Review dynamic values separately and verify the following in an isolated environment.

1. Pause old writers. Inventory pending frames and compare them with authoritative transport receipts. Preserve blocked entries and original expiry during cutover. Apply PostgreSQL migration 002 after 001 or provision persistent Redis with durable acknowledgements and no eviction.
2. Check that verified tenant and local device identities match the store, delivery guard and write ledger. Deny permission and restart. The denied frame must still block its conversation. Require an authorized review with the current review ID and evidence. Discard expired frames after review.
3. Classify each receiveAndHandle callback. Writes need live authorization and a protected ledger. For PostgreSQL apply MESSAGING_LEDGER_SCHEMA_SQL from the ledger subpath. Test codec context isolation, key rotation and recovery. Simulate a lost commit after success and check for one effect and the original replies. Confirm only verified results. Require fresh approval after verified no effect.
4. Simulate a lost send acknowledgement. Check durable transport deduplication and byte equality across retries. For Federation, persist the first signed envelope before dispatch and reject changed routes or bytes. Exercise concurrent journal writes with the conformance package.

Static checks cannot prove durable commits, authority, codec protection or remote deduplication. Keep audit evidence private.
