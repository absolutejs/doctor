# Absolute HTTP audit

Run `bun tests/deep-audits.mjs http` to verify the pinned package, exercise 87 source examples and run the installed consumer on Bun and Node. Doctor covers ten imports and 14 returned methods.

## Review transport and request wiring

- Configure a bare HTTPS origin without a path, credentials, wildcard, query or fragment. HTTP is allowed on loopback for development. Browser transports can use the current location.
- Install web, native or test transports globally. Keep SSR transports in a client or a request-local Bun scope. Provide the callback when entering a scope.
- Use positive integer response and timeout limits. The timeout cap is 2,147,483,647 ms. Consume or cancel raw streams. A timeout does not indicate whether a write reached the server.
- Prefer the client for application requests. A direct transport fetch skips client safeguards. Leave credential and host headers, credentials mode and redirects to the runtime. Pass JSON payloads as the second argument to post, put and patch.
- Doctor compares literal URLs with a visible client transport origin. Dynamic URLs, opaque header collections and transports installed elsewhere still require runtime checks. The client factory is covered. Calls on the shared `http` value are exercised in the installed consumer.

## Runtime evidence

[Runtime 0.2.2](https://github.com/absolutejs/http/pull/5) fixes two conformance failures. The harness now preserves class getters and method receivers, and the negative test always chooses a different origin. The offline harness makes zero provider calls. Opting into the local fixture makes one.

The consumer checks JSON methods, denied headers, origin isolation, redirect mode, deadlines and byte limits under both runtimes. It checks request-local isolation under Bun and credential modes under Node. Bun 1.4.5+absolute.2 reported `include` even for standalone requests constructed with `omit` or `same-origin`. This test does not establish browser cookie behavior or native transport behavior. No external HTTP service receives the test traffic.

[Provider 0.2.3](https://github.com/absolutejs/http/pull/6) adds the package-owned checks. Both release builds passed 15 tests and distribution verification.
