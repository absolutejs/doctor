import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--rag",
  {
    "@absolutejs/rag": process.env.RAG_SPEC ?? "0.42.3",
    "@absolutejs/ai": "0.16.0",
    "@absolutejs/billing": "0.28.0",
    "@absolutejs/sync": "4.5.0",
    "@absolutejs/health": "0.7.0",
    elysia: "2.0.0-beta.6",
    "playwright-core": "1.60.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.test.mjs"),
      `
import assert from "node:assert/strict";
import {createInMemoryRAGStore,createRAGCollection} from "@absolutejs/rag";
import {createRAGHealthChecks} from "@absolutejs/rag/health";
import {createRAGClient} from "@absolutejs/rag/client";
import {prepareRanking} from "@absolutejs/rag/rerank";
import {installSyntheticSpendForTests} from "@absolutejs/billing/spend";
await installSyntheticSpendForTests({kind:"synthetic",maxMicros:0,allow:()=>true});
import {test} from "bun:test";
test("installed RAG retrieval",async()=>{
let calls=0;
const controller=new AbortController();
const store=createInMemoryRAGStore({dimensions:2,mockEmbedding:async text=>{calls++;if(text==="stop")controller.abort(Error("stopped"));return text==="other"?[0,1]:[1,0]}});
const meta={tenant:"one",labels:["original"]};
await store.upsert({chunks:[{chunkId:"a",text:"aurora",metadata:meta}]});
meta.labels.push("edit");
await assert.rejects(store.upsert({signal:controller.signal,chunks:[{chunkId:"a",text:"stop"},{chunkId:"b",text:"other"}]}),/stopped/);
const before=calls;
await assert.rejects(store.embed({text:"x",signal:controller.signal}),/stopped/);
assert.equal(calls,before);
assert.equal(await store.count(),1);
const [match]=await store.query({topK:1,queryVector:[1,0]});
assert.deepEqual(match.metadata.labels,["original"]);
match.embedding[0]=0;
match.metadata.tenant="edit";
const [lexical]=await store.queryLexical({query:"aurora",topK:1,filter:{tenant:"one"}});
lexical.metadata.tenant="changed";
await assert.rejects(store.query({queryVector:[1,0],topK:-1}),RangeError);
await assert.rejects(store.queryLexical({query:"aurora",topK:1.2}),RangeError);
const collection=createRAGCollection({store,defaultTopK:3});
const found=await collection.search({query:"aurora",filter:{tenant:"one"},scoreThreshold:0.9});
assert.deepEqual(found.map(row=>row.chunkId),["a"]);
const ingested=await collection.ingestSource({sourceId:"report",document:{text:"Aurora operations manual."}});
assert.equal(ingested.chunkCount,1);
const client=createRAGClient({path:"/rag",fetch:async (url,init)=>{assert.equal(url,"/rag/search");assert.equal(JSON.parse(init.body).query,"aurora");return Response.json({ok:true,results:found})}});
assert.deepEqual((await client.search({query:"aurora"})).map(row=>row.chunkId),["a"]);
assert.equal(prepareRanking({results:found,query:"aurora",topK:1}).topN,1);
assert.equal(await store.count(),2);
await collection.removeSource({sourceId:"report"});
assert.equal(await store.count(),1);
assert(createRAGHealthChecks().length);
});
`,
    );
    run(root, ["test", "check.test.mjs"]);
  },
);
console.log(
  "RAG installed cancellation, result snapshots, filtered search and source removal passed",
);
