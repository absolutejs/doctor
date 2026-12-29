import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--rag-pinecone",
  {
    "@absolutejs/rag-pinecone": process.env.RAG_PINECONE_SPEC ?? "0.2.3",
    "@absolutejs/rag": "0.42.2",
    "@pinecone-database/pinecone": "8.1.0",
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
import {test} from "bun:test";
import {createPineconeRAG,createPineconeInferenceEmbeddings} from "@absolutejs/rag-pinecone";
test("installed Pinecone adapter",async()=>{
const stop=new AbortController(), batches=[], deleted=[];
const client={
namespace(name){assert.equal(name,"test");return this},
async upsert({records}){batches.push(records);stop.abort(Error("stop"))},
async fetch({ids}){return {records:Object.fromEntries(ids.map(id=>[id,{}]))}},
async deleteMany({ids}){deleted.push(...ids)},
async query({topK,includeMetadata}){assert.equal(topK,1);assert(includeMetadata);return {matches:[{...batches[0][0],score:1}]}}
};
const {store,collection}=createPineconeRAG({client,namespace:"test",vector:{provider:"pinecone",dimensions:2},embedding:async ({signal,kind})=>{assert.equal(signal,stop.signal);assert.equal(kind,"passage");return [1,0]}});
assert(collection);
const chunks=Array.from({length:101},(_,i)=>({chunkId:String(i),text:"data"}));
await assert.rejects(store.upsert({chunks,signal:stop.signal}),/stop/);
assert.deepEqual(batches.map(b=>b.length),[100]);
assert.equal((await store.query({queryVector:[1,0],topK:1}))[0].chunkId,"0");
const chunkIds=[...Array.from({length:1000},(_,i)=>String(i)),"0"];
assert.equal(await store.count({chunkIds}),1000);
assert.equal(await store.delete({chunkIds}),1000);
assert.deepEqual(deleted,chunkIds.slice(0,-1));
let retained=0;
const inference=createPineconeInferenceEmbeddings({model:"local",maxBatchSize:1,client:{async embed({parameters}){assert.equal(parameters.truncate,"NONE");return {data:[{values:[1,0]}],usage:{total_tokens:2}}}},async onResponse(){retained++}});
assert.deepEqual(await inference.embed({texts:["a"],inputType:"query"}),{vectors:[[1,0]],totalTokens:2});
await assert.rejects(inference.request({texts:["a","b"],inputType:"query"}),/batch/);
assert.equal(retained,1);
});
`,
    );
    run(root, ["test", "check.test.mjs"]);
  },
);
