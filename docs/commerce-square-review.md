# Commerce Square provider audit

[Square 0.1.0-beta.8](https://github.com/absolutejs/commerce-adapters/commit/c1be91ee419930deb43bb7c8268a4e4f9dda41b9) ships these checks. Run `absolute-doctor --package @absolutejs/commerce-square --production` with Doctor 0.147.0 or later. The tested Commerce peer is 0.40.1-beta.92 within the range from 0.40.1-beta.64 up to 0.41.0 exclusive.

## Authorization and routing

The adapter defaults to production. A custom base URL overrides the environment. Review that destination before supplying credentials. Use a fresh OAuth state for each authorization and request the scopes needed for the selected features. Supply a refresh callback and token for renewal. Verify merchant identity and permissions in the application.

For webhook verification supply the raw body, signature, signing key and actual notification URL. Terminal accepts a URL argument at verification time. Online payments use the configured URL. Static checks cover wiring only.

## Checkout and refunds

- Pass positive whole cents to a terminal. The adapter rounds and enforces a one-cent minimum, even for zero. Keep the reference within 40 characters and notes within 500 to avoid truncation. Supply the device ID and a stable idempotency key.
- Online checkout requires a location and store with create, read, order lookup and conditional update. Test competing claims on a disposable store. Square rejects embedded checkout and subscriptions here. Check the shipping address before paying a collection order.
- Review the tax rule if requesting automatic tax. Choose one coupon form. Verify the session and idempotency key before refunding and specify positive whole cents for a partial refund.

## Verification

The [source cases](../tests/provider-cases.json) exercise four factories and nineteen methods. The [installed test](../tests/commerce-square-consumer.mjs) checks OAuth URL construction, concurrent renewal, terminal rounding, reference truncation, missing webhook configuration and checkout restrictions with a mock transport. It makes no real charges or refunds.

The scanner cannot follow the token function after construction. Error classes, state generation and failure classification are outside the static review. Optional Commerce methods absent at runtime are outside this adapter's coverage. Confirm webhook delivery, taxes, persistence and payment settlement separately.

The shared [publish run](https://github.com/absolutejs/commerce-adapters/actions/runs/52461998777) reported failure because npm refused to republish Resend 0.19.19-beta.10. The same job published Square 0.1.0-beta.8. Its npm tarball matched the local and CI archives byte for byte, with provenance. The [Resend release](https://github.com/absolutejs/commerce-adapters/actions/runs/52461518909) was verified separately.
