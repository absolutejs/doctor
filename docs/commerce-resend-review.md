# Commerce Resend provider audit

[Commerce Resend 0.19.19-beta.10](https://github.com/absolutejs/commerce-adapters/commit/7fe45435aab47c22fc024f3e39410122bb36d476) ships checks for Doctor 0.147.0 or later. Run `absolute-doctor --package @absolutejs/commerce-resend --production`. The installed test pairs the adapter with Commerce 0.40.1-beta.92 in its supported range from 0.40.1-beta.86 up to 0.41.0 exclusive.

## Choosing a delivery path

- For best-effort messages, configure `createResendEmailProvider` with an error handler that records failures safely. An empty recipient bypasses sending. An API error reaches the handler and the watched Commerce email provider. A resolved send alone does not confirm acceptance.
- For durable retries, use `createStrictResendSender`. Handle rejected promises and reuse the same idempotency key for a retry of the same message within the provider window. Check the returned email ID. An accepted email can still bounce.
- Set reply addresses at construction. The best-effort provider ignores message-level reply routing and idempotency keys. Keep the API key in server configuration and verify the sending domain separately.

## Evidence and limits

The [source cases](../tests/provider-cases.json) exercise both constructors, sender and reply address shapes, injected clients, production reporting and best-effort message fields. Doctor cannot follow the plain function returned by the strict factory. The [installed test](../tests/commerce-resend-consumer.mjs) calls it with a mock client and checks a missing key, a 429 response, a missing acceptance ID and a successful retry. It also verifies the watched marker and best-effort callback. No email leaves the test.

Mailbox syntax checks are limited to obvious input mistakes. Verify DNS, delivery, duplicates and health aggregation in a controlled environment. The error class and normalization helper are tested through delivery behavior.
