import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--rag-sqlite",
  {
    "@absolutejs/rag-sqlite": process.env.RAG_SQLITE_SPEC ?? "0.1.3",
    "@absolutejs/rag": "0.42.2",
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
import {Database} from "bun:sqlite";
import {createSQLiteRAGStore,createSQLiteRAGBackend} from "@absolutejs/rag-sqlite";
test("installed SQLite RAG",async()=>{
const controller=new AbortController();
const db=new Database("fixture.db",{create:true});
const opts={dimensions:2,db,mockEmbedding:async()=>{controller.abort();return [1,0]}};
const {store,getNativeSupport}=createSQLiteRAGBackend({storeOptions:opts});
const a={chunkId:"a",text:"orchard fruit",embedding:[1,0],metadata:{tenant:"a"}};
const b={chunkId:"b",text:"berry fruit",embedding:[0,1],metadata:{tenant:"b"}};
try{
assert.equal(getNativeSupport().nativeActive,false);
await assert.rejects(store.upsert({chunks:[a,{chunkId:"c",text:"cancel"}],signal:controller.signal}),{name:"AbortError"});
assert.equal(await store.count(),0);
await store.upsert({chunks:[a,b]});
const bad={};bad.circular=bad;
await assert.rejects(store.upsert({chunks:[{...a,text:"changed"},{...b,metadata:bad}]}));
await assert.rejects(store.query({queryVector:[1,0],topK:-1}),/topK/);
await assert.rejects(store.queryLexical({query:"fruit",topK:0.5}),/topK/);
}finally{db.close()}
const reopened=new Database("fixture.db");
try{
const store=createSQLiteRAGStore({db:reopened,dimensions:2});
assert.equal((await store.query({queryVector:[1,0],topK:1}))[0].chunkText,a.text);
assert.deepEqual((await store.queryLexical({query:"fruit",topK:1,filter:{tenant:"b"}})).map(x=>x.chunkId),["b"]);
assert.equal(await store.count({chunkIds:["a"],filter:{tenant:"b"}}),2);
assert.equal(await store.delete({chunkIds:["a"]}),1);
await store.clear();
assert.equal(await store.count(),0);
}finally{reopened.close()}
});
`,
    );
    run(root, ["test", "check.test.mjs"]);
  },
);
