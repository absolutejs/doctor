# Compliance and SOC 2 review

Install `@absolutejs/compliance@0.13.0` or later. Run `absolute doctor --compliance` or `absolute-doctor --compliance`. The package provides the checks, so no new Doctor binary is needed. Use `--metadata-only` to avoid executing an installed diagnostics provider.

Doctor checks static policy declarations, consent stores, grants, revocations, purges, Dispatch policy wiring, retention, erasure, evidence collection, audit reader shape and SOC 2 review settings. Calls with dynamic evidence require runtime checks. Never paste personal data, archive keys or raw evidence into a diagnostic report.

## Before enabling deletion

Review [the migration](https://github.com/absolutejs/compliance#upgrading-to-013). Run previews per tenant. Test a tenant with an extended retention period, an exempt class and an out-of-scope row. Confirm that an unknown classification prevents any deletion. Review each error and reconcile any completed batches before a retry.

## Before sending messages

Run the [store and adapter tests](https://github.com/absolutejs/compliance/blob/main/tests/safety.test.ts) with a disposable PostgreSQL database in COMPLIANCE_TEST_DATABASE_URL. Verify that a delayed grant or a grant tied with a revocation cannot restore access. Try a revoked fallback with a memory adapter. Dispatch must reject before invoking it. Check Audit separately and review any unconfirmed writes.

## Reviewing evidence

Use the [offline starter and server guide](https://github.com/absolutejs/compliance/blob/main/SOC2.md) for synthetic examples. Run `reviewSoc2Evidence` privately with the original assessment, archive snapshot, record ID, independent scope, trusted keys and checkpoint, and a host-defined clock and age limit. Block on exceptions, gaps or stale results. Compare expected collection windows to receipts independently. A documented result describes the selected controls only. An independent examination is a separate process.

## Reproduce

Run `bun run build` then `bun tests/compliance-consumer.mjs`. Repeat with `ABSOLUTE_SPEC=0.20.0-beta.564`. Set COMPLIANCE_SPEC to a candidate tarball to check it before publication. The fixture covers twelve invalid calls, dynamic inputs, metadata-only mode, application isolation and redaction.
