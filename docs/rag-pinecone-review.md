# RAG Pinecone audit

Run `bun tests/deep-audits.mjs rag-pinecone` for 85 source examples and an installed consumer with injected clients. Run `bun tests/deep-audits.mjs --runtime-fixes rag-pinecone` for the earlier runtime patch alone.

## Integration checks

- Match the Pinecone provider, dimensions and distance metric to the index. Supply an index name and runtime credentials or inject a client. A named namespace requires a client that can select it. Check the namespace before clearing.
- For index creation, choose either a serverless cloud and region or a pod environment and type. Validate replica counts, the deletion policy and readiness polling intervals. Doctor never provisions an index.
- Use finite vectors of the configured length, unique chunk IDs and positive query limits. When both selectors are supplied, nonempty IDs take precedence over filters for count and delete. Filtered counts use a query capped at 10,000 matches. A filtered delete can remove more records than the count reports.
- Send nonblank texts in batches within the configured inference limit (90 by default). Choose passage or query explicitly. The response hook can retain the raw response before usage and vector validation. Verify retention and funding separately.

## Release evidence

[Runtime 0.2.2](https://github.com/absolutejs/rag-adapters/pull/8) forwards cancellation and passage intent to fallback embeddings, checks cancellation between 100-record writes and deduplicates IDs before 1,000-record fetch and delete batches. Cancellation cannot undo a completed write.

[Provider 0.2.3](https://github.com/absolutejs/rag-adapters/pull/9) reviews six imports and fourteen returned methods. Both versions passed the local build, type check, changelog and 17 tests. The installed fixture exercises cancellation after the first write, query mapping, duplicate IDs across batches, inference limits and response retention. No live Pinecone credentials, paid inference or remote index operations were used.
