# RAG SQLite audit

Run `bun tests/deep-audits.mjs rag-sqlite` for 96 source examples and the installed file-backed consumer. Run `bun tests/deep-audits.mjs --runtime-fixes rag-sqlite` to replay the earlier patch.

## Integration checks

- The default database lives in memory. Supply a persistent path or an open Bun SQLite connection when records must survive a restart. An injected connection owns its busy timeout. Zero is valid and means no waiting for locks.
- Use separate names for the JSON table and the native vector table. SQLite identifiers are case insensitive. Choose cosine or L2 distance and the vec0 mode for native search. When automatic resolution is disabled, arrange a preloaded extension or a trusted path. Review initialization SQL manually. Doctor never loads the extension or runs that SQL.
- Inspect native support after startup. Optional vec0 can fall back to JSON search. Set requireAvailable when that would violate the service requirements.
- Match embedding dimensions and keep chunk IDs distinct. Direct vector and lexical searches allow zero results. Collection searches expect positive limits. Count and delete match the union of IDs and filter matches. Check both selectors before deleting records.

## Release evidence

[Runtime 0.1.2](https://github.com/absolutejs/rag-adapters/pull/12) checks cancellation before writing explicit vectors and after awaiting embeddings. Both query paths validate result limits. A JSON batch now rolls back when a later row fails serialization, including when JSON is used after a native failure. Nine tests reproduced failures on the previous source.

[Provider 0.1.3](https://github.com/absolutejs/rag-adapters/pull/13) covers four entry points and 21 method combinations. The package suite exercises the Linux x64 vec0 extension and the JSON path. The installed fixture omits optional packages and reopens a file to verify rollback, ranking, metadata filtering, counts and deletion. Other native platforms remain untested.
