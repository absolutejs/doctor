# eSign audit

Run `bun tests/deep-audits.mjs esign` for 85 static examples and the installed consumer. Doctor checks 12 imports and six operations on providers selected by `resolveESignProvider`.

## Before sending

- Keep the saved reference within 64 characters and the title within 100. Use 1–10 documents and 1–20 signers with unique IDs and distinct addresses. Place at least one field for every signer. Match field IDs to this request and use one-based pages, nonnegative positions and positive dimensions.
- Doctor leaves PDF bytes and size for runtime review. It cannot establish page boundaries, document ownership, agreement validity or permission to sign. The runtime checks a PDF header and size, not document authenticity.
- Check the selected provider, owner, binding, token source and callback URLs. Confirm the launch URL is HTTPS outside local development. Review the separate signing, request, download, connection, status and webhook health checks.
- Reconcile callbacks against the saved provider, request ID and reference before recording a completed agreement. Never retry an ambiguous create automatically. A timeout does not establish whether a provider accepted a request.

## Release evidence

[Runtime 0.1.2](https://github.com/absolutejs/esign/pull/6) preserves the provider deadline when a caller passes a signal, respects pre-cancellation, checks a requested binding before constructing a provider, verifies the returned provider ID and compares explicitly supplied references even when empty. Four failures were reproduced before the patch.

[Provider 0.1.3](https://github.com/absolutejs/esign/pull/7) adds source review separately. Both local builds passed 16 tests. The isolated Bun consumer checks identity changes, grant continuity, field validation, timeout behavior, bounded provider errors and health registration. It uses synthetic accounts, PDF header bytes and injected HTTP responses. No provider received an agreement.
