# Secrets and credential delivery

Run `absolute-doctor --secrets --production` or use `absolute doctor --secrets --production` with Doctor 0.46. The scanner examines direct imports, aliases and statically traceable calls without resolving credentials or contacting providers. Dynamic values need runtime checks. Metadata-only mode skips the source review.

Review the [Secrets migration guide](https://github.com/absolutejs/secrets#migrating-to-011) before enabling v2 grants. Use independent tenant and organization IDs. Ensure two tenants using the same name resolve different synthetic values. Check that a revoked ID stays unusable after a restart. Verify that a redirect cannot forward a credential to another origin. Have the provider return a minimal projection and use a test double that echoes the synthetic credential to confirm rejection.

Run two identical requests against a one-use grant. Confirm that only one reaches the provider. Simulate loss of acknowledgement after a send. Review the provider's records before confirming or approving an identical retry. Verify a stale completion cannot overwrite the decision. Keep operator authorization, reconciliation, review reasons and real credentials in the trusted host.

Check encrypted-file permissions and stale writer rejection. During rotation prove the replacement before expiry or restore the previous version. Invalidate cached values on all workers and restart adapters after master-key changes. Test redaction using synthetic data only.

Run `bun run build` and `bun tests/secrets-consumer.mjs` in Doctor. To exercise an older CLI with the candidate engine in a temporary consumer, set `DOCTOR_OVERRIDE=1 ABSOLUTE_SPEC=0.20.0-beta.567`. Omit the override to test a framework release with the updated dependency.
