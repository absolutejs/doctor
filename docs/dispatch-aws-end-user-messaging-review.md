# Dispatch AWS End User Messaging

The 0.5.3 provider reviews five exported functions and five returned methods with Doctor 0.147.0 or later.

- Send through protected Dispatch messaging with tenant and cutover-bound idempotency. Direct sends lack authorization. Protected sends reject dry runs and per-message AWS overrides. WhatsApp requires the social client and originating phone number ID together.
- Supply the phone pool, configuration set and Protect configuration to the readiness probe. Accessible resources alone cannot prove that a destination receives events.
- Bind intake and draining to the same managed AWS inbox scope. Verification must authenticate the request and return the bound account. Returning true only works with synthetic intake. Configure onEvent for inline processing and for draining. Keep managed drain limits between 1 and 500.
- Create registrations with RegistrationType. Use a nonblank ID to inspect, update or submit. Each field takes one of text, choices or attachmentId. The optional second submit argument is a boolean.

## Runtime regression

[The separate 0.5.2 release](https://github.com/absolutejs/dispatch-adapters/actions/runs/52472000349) fixed event time parsing. Three regression cases previously threw at inbox admission. Numeric and decimal-string epoch milliseconds now survive draining. Invalid dates return HTTP 400 before admission. ISO dates remain covered. The package suite passed 19 tests.

Run `bun tests/deep-audits.mjs dispatch-aws-end-user-messaging`. The installed consumer uses Dispatch 0.14.6 with fixture authorizations, offline AWS clients and a scoped inbox double. It checks protected SMS, denied calls, readiness, SDK registration inputs, account mismatch, required event IDs, timestamp handling and delivery mapping. Static checks cannot authenticate a live callback or prove storage durability, registration approval or delivery.
