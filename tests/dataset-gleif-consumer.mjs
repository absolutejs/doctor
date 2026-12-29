import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/discover": "0.4.2",
    "@absolutejs/dataset-gleif": process.env.DATASET_GLEIF_SPEC ?? "0.0.8",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {Database} from "bun:sqlite";
 import {gleifSource,normalizeCompanyName} from "@absolutejs/dataset-gleif";
 const snapshotPath="test.sqlite";
 const db=new Database(snapshotPath);
 db.exec("CREATE TABLE company(lei TEXT,name TEXT,norm_name TEXT,country TEXT,status TEXT); INSERT INTO company VALUES ('ID','Example','example','US','INACTIVE')");
 db.close();
 let count=0;
 const fetch=async url=>{
   count++;
   assert.equal(new URL(url).searchParams.get("page[size]"),"10");
   return Response.json({data:[{attributes:{lei:"REMOTE",entity:{legalName:{name:"Other"},status:"INACTIVE"}}}]});
 };
 const active=gleifSource({snapshotPath,fetch});
 const all=gleifSource({snapshotPath,fetch,activeOnly:false});
 assert.equal(normalizeCompanyName("The Example, Inc."),"example");
 assert.equal(active.findPeople,undefined);
 assert.equal(await active.findCompany({domain:"test.example"}),null);
 assert.equal(await active.findCompany({name:"Example Inc."}),null);
 assert.equal((await all.findCompany({name:"Example"})).registryId,"ID");
 assert.equal(count,0);
 assert.equal(await active.findCompany({name:"Other"}),null);
 assert.equal((await all.findCompany({name:"Other"})).registryId,"REMOTE");
 assert.equal(count,2);
`,
    ]),
);
console.log("GLEIF snapshot filtering, live fallback and normalization passed");
