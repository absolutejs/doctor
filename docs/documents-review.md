# Documents

Documents 0.3.3 provides checks for 35 imports and 30 returned methods with Doctor 0.147.0 or later. The probes cover the root, helpers, PDF, audio and health entry points.

- Pass bytes to document readers. Uploads take a name and encoded content, with UTF-8 or base64 selected by `utf8` or `base64`. Use a text format for an explicit format override. Route PDFs and other binary inputs by content type or filename.
- Supply named extractors with support and extraction callbacks. Registered extensions include the leading dot. Registration priority orders matches. Explicit extractors run first, and duplicate extractor names are deduplicated. Use `extractDocuments` to supply the recursive context for email, mailbox and archive extraction.
- Only select local trust for local recognition and transcription. Validate the OCR provider and the checkpoint load and save pair. Scope checkpoints to the caller and change provider identity when recognition semantics change. The package cannot enforce trust or durability through static checks.
- Use explicit positive byte and page limits and a reader callback with `withBoundedPDF`. Keep the work inside an isolated worker without application credentials. The audio entry point requires explicit byte and time limits up to 32 MiB and 600 seconds. Raw PCM must be 16 kHz mono signed 16-bit little-endian. Doctor leaves the actual bytes and native tool availability for runtime verification.
- Health checks track OCR, transcription and checkpoints. Pure formatting and text helpers, schema values and raw document contents are outside this configuration review.

## Runtime regressions

Six tests failed before the [0.3.2 routing fixes](https://github.com/absolutejs/documents/actions/runs/52483538467). Native, OCR and paged PDF extractors now agree on media types and file extensions. A parameterized PDF type matches. An unrelated MIME parameter or URL query ending in a PDF reference cannot select the PDF parser. Registry entries for a base media type match parameterized inputs while preserving the original metadata. Parameter-specific entries still require an exact match ignoring case and outer whitespace.

Run `bun tests/deep-audits.mjs documents` for 148 source examples and an installed runtime consumer. It checks routing, encoded uploads, registry selection, trust, health, document size and PCM limits. On Linux with Poppler, prlimit and ffmpeg it also reads a generated one-page PDF, rejects a missing page and converts one second of silence. Those native checks passed locally. All 33 package tests, lint, typecheck, the Bun 1.4.4 CI build and Bun 1.4.2 release build passed.
