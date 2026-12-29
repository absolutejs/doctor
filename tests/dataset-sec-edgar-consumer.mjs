import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/discover": "0.4.2",
    "@absolutejs/dataset-sec-edgar":
      process.env.DATASET_SEC_EDGAR_SPEC ?? "0.0.8",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {secEdgarSource} from "@absolutejs/dataset-sec-edgar";
 const paths=[];
 const source=secEdgarSource({userAgent:"fixture (test@example.org)",maxFilings:3,fetch:async (url,init)=>{
   paths.push(new URL(url).pathname);
   assert.equal(init.headers["User-Agent"],"fixture (test@example.org)");
   assert(init.signal);
   if(url.endsWith("company_tickers.json"))return Response.json([{cik_str:4,title:"Example Health"},{cik_str:11,title:"Example Inc."}]);
   if(url.includes("/submissions/"))return Response.json({filings:{recent:{
     form:["10-K","4","4","5","3","4"],accessionNumber:["00","01","02","0-3","04","05"],
     primaryDocument:["none","a.xml",null,"folder/b.xml","c.xml","d.xml"]
   }}});
   const owner=url.endsWith("b.xml")?"BETA TEST":"ALPHA TEST";
   return new Response("<rptOwnerName>"+owner+"</rptOwnerName><isDirector>1</isDirector>");
 }});
 assert.deepEqual(await source.findPeople({company:"Example",limit:0}),[]);
 assert.equal(paths.length,0);
 assert.equal((await source.findCompany({name:"Example"})).registryId,"CIK0000000011");
 const people=await source.findPeople({company:"Example"});
 assert.deepEqual(paths,["/files/company_tickers.json","/submissions/CIK0000000011.json","/Archives/edgar/data/11/01/a.xml","/Archives/edgar/data/11/03/b.xml","/Archives/edgar/data/11/04/c.xml"]);
 assert.deepEqual(people.map(p=>p.fullName),["Test Alpha","Test Beta"]);
 assert.equal((await source.findPeople({company:"Example",limit:1})).length,1);
 assert.equal(await source.findCompany({domain:"example.org"}),null);
`,
    ]),
);
console.log(
  "SEC EDGAR ticker selection, request limits and filing alignment passed",
);
