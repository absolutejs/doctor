# Outbound request review

Run `absolute-doctor --egress --production` against a direct dependency. The shared scanner checks static calls without evaluating application code, resolving DNS or printing destinations. Dynamic values need a runtime review. Metadata-only mode skips source checks.

1. Start with [Egress 0.4](https://github.com/absolutejs/egress#migration-to-04). Confirm an empty host list denies everything. Verify that mixed DNS answers fail before a connection and the selected public address retains the authorized TLS hostname.
2. Use the built-in pinned transport. A wrapper around global fetch needs independent review. Verify manual redirect handling, cancellation and byte limits during streaming. Check that an oversized response is cancelled even without Content-Length.
3. Use synthetic credentials. Exercise same-origin and unapproved redirects, approved read-only origins and return hops. No caller headers or credentials should cross the origin boundary. Simulate a failed POST and confirm a single attempt. Reconcile unknown write outcomes before retrying.
4. For direct pinnedPublicRequest users, check all resolved addresses, destination authorization, redirect handling and decompression limits separately. Ensure audit logs contain no path, query, body or credentials.

Run `bun run build` and `bun tests/egress-consumer.mjs` to exercise the packed CLI.

## Package-owned checks

Egress 0.4.4 adds checks for six imports and the policy's returned `authorize` method. Doctor 0.147.0 or later runs them alongside the host checks. The provider compares visible destinations, methods and ports with the policy that created the receiver. An empty host list is valid and denies every destination. A wildcard allows subdomains and excludes the bare domain.

Use exact HTTPS origins for permitted redirects. Keep redirects within 0–20, timeout within 1–2,147,483,647 milliseconds and the response header limit within 1–1,048,576 bytes. Provide positive body limits and a resolver. Use the pinned transport. Review any custom transport and request implementation separately. Enable denial health reporting only when refusals indicate a configuration problem.

Run `bun tests/deep-audits.mjs egress` to replay 78 source examples, the existing CLI checks and the installed runtime consumer against the same npm archive. Synthetic resolution and transport exercise default denial, permitted redirects, credential isolation, origin-only audit records, cancellation and response limits without network access. All 28 package tests passed under both Bun 1.4.4 and 1.4.2. Live DNS answers, certificate validation and transport implementation remain runtime responsibilities.
