import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--ai-gateway",
  {
    "@absolutejs/ai-gateway": process.env.GATEWAY_SPEC ?? "0.3.0",
    "@absolutejs/billing": "0.27.0",
    "@absolutejs/rag": process.env.RAG_SPEC ?? "0.34.0",
    "@absolutejs/ai": "0.13.0",
    "@absolutejs/voice": "0.1.0",
    "@absolutejs/voice-lmnt": "0.1.0",
    "@absolutejs/sync": "4.0.0",
    elysia: "2.0.0-rc.1",
  },
  ({ check }) => {
    const rerank =
      'import {createRerankGateway} from "@absolutejs/ai-gateway";const gateway=createRerankGateway({maxCandidates:1001,price:{model:"rerank-2"}});gateway.run(grant,work)';
    assert(
      check(rerank, ["--ai-gateway"], 1).some(
        (r) => r.status === "fail" && r.detail.includes("candidates"),
      ),
    );
    assert(
      check(rerank, ["--rag"]).some((r) => r.id.endsWith("/rerank-scope")),
    );
    const embedding =
      'import {createEmbeddingGateway} from "@absolutejs/ai-gateway";const gateway=createEmbeddingGateway({dimensions:1537,price:{model:"text-embedding-3-small"}});gateway.run(grant,work)';
    assert(
      check(embedding, ["--ai-gateway"], 1).some(
        (r) => r.status === "fail" && r.detail.includes("dimensions"),
      ),
    );
    assert(
      check(embedding, ["--rag"]).some((r) =>
        r.id.endsWith("/embedding-scope"),
      ),
    );
    const init =
      'import {createAIGateway} from "@absolutejs/ai-gateway";const gateway=createAIGateway(config);';
    const rows = check(
      init + "gateway.run({maxOutputTokens:999999},async()=>{})",
      ["--ai-gateway", "--production"],
      1,
    );
    assert(
      rows.some(
        (r) => r.status === "fail" && r.label === "createAIGateway.run",
      ),
      JSON.stringify(rows.map((r) => r.label)),
    );
    assert(
      check(init, ["--voice-lmnt"]).some(
        (r) => r.id.endsWith("/retired") && r.status === "warn",
      ),
    );
    assert(
      !check(init + "gateway.run(grant,work)", ["--ai"]).some(
        (r) => r.id === "@absolutejs/ai/spend",
      ),
    );
    assert(check(init, ["--ai"]).some((r) => r.id === "@absolutejs/ai/spend"));
  },
);
