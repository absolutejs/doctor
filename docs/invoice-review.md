# Billing 0.25 invoice review

Run `bunx @absolutejs/doctor@0.55.0 --billing --production` with Billing installed directly. Add `--metering` to inspect collection settings. The shared checks also run during normal discovery. Use `--metadata-only` to omit source inspection.

- Plan literals are checked for safe base fees, minimum charges, denomination, currency, rounding, pricing strategies, allowances and increasing graduated bands. A global Infinity can terminate a band. A dynamic bound remains unverified.
- Preview checks cover explicit usage, negative quantities, invalid periods and currency mismatches where values are known. Use zero for an observed inactive dimension.
- The invoice ledger requires a transaction provider, a meter and a trusted roster function. Verify supplemental and historical price callbacks when supplied. Finalization requires a tenant, nonempty period and roster revision. Review requires a tenant and period.

Doctor never calls pricing functions or opens invoice storage. A skipped check requires review. The CLI cannot determine whether an authenticated roster is complete or a supplemental verifier is truthful. Verify this against the application's archived records. Exercise transaction rollback, overlap, competing accounts, concurrent retries, closed periods and changed historical evidence in an isolated database.

See the [Billing migration and operations guide](https://github.com/absolutejs/billing/blob/8db36c9c8b60dfbb69ab176f619978875b5ab9a8/docs/invoices.md). After building Doctor, run `bun tests/invoices-consumer.mjs` to exercise the installed CLI and reconcile one invoice across separate processes.

## Delivery and collection

With Billing 0.25 and Doctor 0.55, the checks cover explicit destination modes, duplicate IDs, endpoint restrictions, timeouts, collection approval readers, currency precision and operator review fields. Supply the approval ID to authorizeCollection. A reviewed replay requires explicit confirmation that the previous submission had no effect. Verify older consumers before adding new delivery settings.

Doctor never sends an invoice or tests provider credentials. The host must verify receiver identity, approval provenance, key retention, access control, schedules, audit records and actual provider results. Treat a skipped dynamic option as unverified. See the [delivery protocol and rollout instructions](https://github.com/absolutejs/billing/blob/22907f5055e3390dc6ecba6a35e91bb9f6c46bea/docs/delivery.md). The packed invoice consumer uses synthetic callbacks and three Bun processes to test finalization, collection and settlement.
