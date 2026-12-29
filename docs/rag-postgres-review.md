# RAG PostgreSQL audit

Run `bun tests/deep-audits.mjs rag-postgres` for 93 source examples and the installed consumer. Add `--runtime-fixes` for the earlier patch. The default consumer verifies cancellation and invalid limits without opening a database connection. To include retrieval, set `DOCTOR_RAG_POSTGRES_TEST_URL` to a disposable PostgreSQL database with pgvector installed and permission to create schemas. This creates and drops a randomly named schema.

## Integration checks

- Inject a Bun SQL client or use a PostgreSQL URL. An injected client takes precedence. Without either, the store tries RAG_POSTGRES_URL, then DATABASE_URL, then a local demonstration database. Keep credentials out of source. Closing the store closes its client.
- Use simple schema and table identifiers. The direct factory defaults to public. Set schemaName to null for the connection's search path. Match the embedding dimensions and metric to the existing column and index. Choose HNSW tuning for HNSW or list count for IVFFlat. A store without an index has no rebuild method.
- Use nonnegative integer limits in direct store queries. Native lexical search accepts up to 10,000 results and requires a supported SQL filter. Portable lexical search ranks candidates in memory. Collection search expects a positive result limit.
- IDs and a filter select the union of both sets for count and deletion. A filter does not restrict explicitly supplied IDs. Confirm the schema and table before clearing. Static checks cannot verify permissions, database extensions, tenant isolation or query performance.

## Release evidence

[Runtime 0.2.4](https://github.com/absolutejs/rag-adapters/pull/10) checks cancellation before embedding and between inserts. Cancellation during embedding stops the batch before the first insert. Previously committed rows remain. Vector and portable lexical queries now reject invalid limits before initialization. Four regression tests failed before the patch. Native lexical limits already passed.

[Provider 0.2.5](https://github.com/absolutejs/rag-adapters/pull/11) checks four factories and 21 method combinations. Both releases were built and tested locally with Bun 1.3.14 and 1.4.2. The 17 tests include PostgreSQL 15 with pgvector, a restricted schema owner and recovery after setup failure. The installed database fixture checks vector ranking, tenant-filtered native and portable search, combined selectors and deletion.
