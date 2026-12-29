# RAG audit

Run `bun tests/deep-audits.mjs rag` for 158 source examples and the installed retrieval fixture. Use `bun tests/deep-audits.mjs --runtime-fixes rag` to replay the earlier memory store patch.

## Integration checks

- A collection needs a vector store with embedding, query and upsert methods. Match embedding dimensions to the store. Keep sample vectors nonempty and finite. Use a persistent store and an approved provider in production.
- Assign distinct chunk IDs and a stable source ID. Supply a single document, upload or URL. Keep overlap smaller than the maximum chunk length. In the memory store, passing IDs and a filter to delete removes matches from either selector.
- Use a positive collection result limit and rerank candidate count. The direct memory query accepts zero. HTTP rerankers need credentials, a trusted HTTPS endpoint and a timeout between 1 and 60,000 milliseconds. Keep credentials out of source.
- Managed sync needs a tenant and durable checkpoints. Use separate synthetic fixtures for state callbacks. Give sources distinct IDs and supply both authorization and enqueue callbacks for scheduled handoff. Linked Gmail needs an explicit mailbox, owner, tenant and authorization.
- Verify the client search path, fetch callback and health thresholds. Static review cannot prove runtime tenant isolation, remote authorization, spending policy or checkpoint durability.

## Release evidence

[Runtime 0.42.2](https://github.com/absolutejs/rag/pull/13) rejects canceled memory embeddings and upserts, including cancellation while preparing a batch. It keeps input metadata, returned metadata and returned vectors separate from the stored values. Metadata must now be structured-cloneable. Direct vector and lexical queries reject negative, fractional and nonfinite limits.

[Provider 0.42.3](https://github.com/absolutejs/rag/pull/14) covers 17 imports and 20 method combinations. Both builds passed 1,070 tests with PostgreSQL 17, pgvector and Chrome, both type checks, lint and the built research and web recovery checks. The installed consumer uses zero-budget synthetic billing with deterministic embeddings, filtered search, ranking, a stubbed client and source removal. It does not contact paid providers or live connectors. Research, administration and framework exports have broader package tests than the static checks described here.
