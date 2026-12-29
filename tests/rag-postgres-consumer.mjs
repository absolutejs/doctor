import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--rag-postgres",
  {
    "@absolutejs/rag-postgres": process.env.RAG_POSTGRES_SPEC ?? "0.2.5",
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
import {createPostgresRAGStore,createPostgreSQLRAG} from "@absolutejs/rag-postgres";
test("installed PostgreSQL RAG adapter",async()=>{
const url=process.env.DOCTOR_RAG_POSTGRES_TEST_URL;
const schemaName="audit_"+crypto.randomUUID().replaceAll("-","");
const options={schemaName,dimensions:3,indexType:"none",connectionString:url??"postgres://localhost:1/unused"};
const controller=new AbortController();
let calls=0;
const store=createPostgresRAGStore({...options,mockEmbedding:async()=>{calls++;controller.abort(Error("stop"));return [1,0,0]}});
const portable=createPostgresRAGStore({...options,lexicalMode:"portable"});
try{
assert(createPostgreSQLRAG({store}).getCapabilities());
await assert.rejects(store.embed({text:"test",signal:AbortSignal.abort(Error("early"))}),/early/);
assert.equal(calls,0);
await assert.rejects(store.embed({text:"test",signal:controller.signal}),/stop/);
await assert.rejects(store.upsert({chunks:[{chunkId:"a",text:"a"}],signal:controller.signal}),/stop/);
await assert.rejects(store.query({queryVector:[1,0,0],topK:-1}),/topK/);
await assert.rejects(portable.queryLexical({query:"a",topK:0.5}),/topK/);
assert.deepEqual(await store.query({queryVector:[1,0,0],topK:0}),[]);
if(!url)return;
await store.upsert({chunks:["a","b"].map((tenant,i)=>({chunkId:tenant,text:"orchard fruit",metadata:{tenant},embedding:i?[0,1,0]:[1,0,0]}))});
assert.equal(await store.count(),2);
assert.equal((await store.query({queryVector:[1,0,0],topK:1}))[0].chunkId,"a");
for (const s of [store,portable])assert.deepEqual((await s.queryLexical({query:"orchard",topK:1,filter:{tenant:"b"}})).map(x=>x.chunkId),["b"]);
assert.equal(await store.count({chunkIds:["a"],filter:{tenant:"b"}}),2);
assert.equal(await store.delete({chunkIds:["a"]}),1);
assert.equal(await store.count(),1);
}finally{
await store.close();await portable.close();
if(url){const db=new Bun.SQL(url);try{await db.unsafe('drop schema if exists "' +schemaName+ '" cascade')}finally{await db.close()}}
}
});
`,
    );
    run(root, ["test", "check.test.mjs"]);
  },
);
