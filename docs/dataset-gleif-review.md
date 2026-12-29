# GLEIF dataset provider audit

[Dataset GLEIF 0.0.8](https://github.com/absolutejs/dataset-adapters/commit/ab7c685337f2002cad7a4f241429221ce3a4f1ad) ships the Doctor checks. Use `absolute-doctor --package @absolutejs/dataset-gleif --production` with Doctor 0.147.0 or later. The adapter requires Discover 0.0.3 or later. The installed test uses 0.4.2 and Bun SQLite.

Pass the legal company name to `findCompany`. A domain alone returns no result. Names consisting entirely of suffixes or punctuation can normalize to an empty snapshot key. A registry hit can be a different entity with the same name. Verify the LEI and country. The Discover interface also allows people lookup, which this adapter does not implement.

Set `snapshotPath` to a local SQLite file. Opening is lazy and read-only. A missing, unreadable or unmatched snapshot can cause a live request. If queries must remain offline, supply a fetch implementation that prevents network access. Doctor inspects the settings without opening the file.

## Active entity selection

[Runtime fix 0.0.7](https://github.com/absolutejs/dataset-adapters/commit/966c725a8f25a7fff9f7a2b4ae83164d5479d434) corrected two paths that returned inactive records. The default now requires ACTIVE status. A snapshot hit with only inactive or unknown status returns null locally. The live path tries an eligible exact name, then another eligible entry, and returns null when none qualifies. Use `activeOnly: false` deliberately for historical records.

Both regression tests failed before the change. The [installed consumer](../tests/dataset-gleif-consumer.mjs) checks the runtime fix and the subsequent provider release with a disposable SQLite snapshot and mock API. The [source cases](../tests/provider-cases.json) cover both exports, unsupported people lookup, malformed inputs, live fallback and production settings. No live registry requests are needed.

The [0.0.7 build](https://github.com/absolutejs/dataset-adapters/actions/runs/52463779381) matched the independently installed npm archive with provenance. Its integrity was `sha512-ZJDq3eJVjMEpeKyyMFXnb5k8gSo7KcDKPUPg3xSH3G7p+zBJKjaiSShb8B1/t5CGVMBxNDzy8vsGnYfNz/E+hg==`.
