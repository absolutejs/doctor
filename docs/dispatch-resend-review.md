# Dispatch Resend

Use Dispatch Resend 0.10.4 with Doctor 0.147.0 or later. The provider covers six exports and seven returned methods.

- Use createResendAdapter with an emails.send client and a sender default or explicit sender. Dispatch handles protection. The installed test captures the actual Resend SDK request before transport.
- For createVerifiedResendAdapter, bind the account, credential supplier and capture store. Keep synthetic responses outside production. Verify the stored attempt against provider readback before accepting it. The consumer checks retriesDisabled, lookup and verifyAcceptance, including changed content.
- Pass protection first and a key-bound client factory second to createResendEffectAdapterDriver. Execute email.send with a tag-safe effect ID and the RESEND_API_KEY binding for the provider SDK at https://api.resend.com. Retain the returned resource ID for reconciliation.
- createResendEffectQueryDriver needs the exact adapter and resource reference, cancellation signal and credential binding. The installed test checks cancellation before the request and rejection of an effect tag mismatch.
- Use verifyResendEffectWebhook on the raw body and original headers. normalizeResendEffectWebhook alone performs no signature verification. The consumer signs a local fixture and checks that changing the body invalidates it. Evidence of provider acceptance does not establish recipient delivery.

## Runtime regression

[The separate 0.10.3 fix](https://github.com/absolutejs/dispatch-adapters/commit/96e1bd92b73afb649adadeafce8ced195b3f2255) supplies replyTo to Resend 6.18.0, which produces reply_to in the HTTP body. Existing injected clients still receive the reply_to alias. The original mock passed while the real SDK discarded the address. The SDK serialization regression and a whitespace-only sender test failed before the fix. All 37 package tests passed afterward.

Run `bun tests/deep-audits.mjs dispatch-resend`. Dispatch 0.14.6 and Execution 0.18.2 are installed alongside the SDK. The credential, authorization, ledger, capture and response fixtures do not establish live account access or persistent storage.
