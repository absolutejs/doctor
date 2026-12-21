# Outbound request review

Run `absolute-doctor --egress --production` against a direct dependency. The shared scanner checks static calls without evaluating application code, resolving DNS or printing destinations. Dynamic values need a runtime review. Metadata-only mode skips source checks.

1. Start with [Egress 0.4](https://github.com/absolutejs/egress#migration-to-04). Confirm an empty host list denies everything. Verify that mixed DNS answers fail before a connection and the selected public address retains the authorized TLS hostname.
2. Use the built-in pinned transport. A wrapper around global fetch needs independent review. Verify manual redirect handling, cancellation and byte limits during streaming. Check that an oversized response is cancelled even without Content-Length.
3. Use synthetic credentials. Exercise same-origin and unapproved redirects, approved read-only origins and return hops. No caller headers or credentials should cross the origin boundary. Simulate a failed POST and confirm a single attempt. Reconcile unknown write outcomes before retrying.
4. For direct pinnedPublicRequest users, check all resolved addresses, destination authorization, redirect handling and decompression limits separately. Ensure audit logs contain no path, query, body or credentials.

Run `bun run build` and `bun tests/egress-consumer.mjs` to exercise the packed CLI.
