import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/discover": "0.4.2",
    "@absolutejs/dataset-github": process.env.DATASET_GITHUB_SPEC ?? "0.0.6",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {githubSource} from "@absolutejs/dataset-github";
 const calls=[];
 const source=githubSource({token:"synthetic",userAgent:"dataset-test",maxMembers:2,fetch:async(url,init)=>{
   const {pathname,searchParams}=new URL(url);
   calls.push(pathname);
   assert.equal(init.headers.Authorization,"Bearer synthetic");
   assert.equal(init.headers["User-Agent"],"dataset-test");
   assert(init.signal);
   if(pathname==="/orgs/example")return Response.json({type:"Organization",login:"example",blog:"https://www.example.org/docs"});
   if(pathname==="/orgs/example/public_members"){
     assert.equal(searchParams.get("per_page"),"2");
     return Response.json([{login:"alpha"},{login:"beta"}]);
   }
   assert.equal(pathname,"/users/alpha");
   return Response.json({name:"Example",bio:"Founder"});
 }});
 assert.equal((await source.findCompany({domain:"example.org"})).domain,"example.org");
 assert.equal((await source.findPeople({company:"Example",limit:1})).length,1);
 assert.deepEqual(calls,["/orgs/example","/orgs/example","/orgs/example/public_members","/users/alpha"]);
 for(const [status,reason] of [[401,"credentials"],[403,"rate_limited"],[429,"rate_limited"],[500,"down"]]){
  const bad=githubSource({fetch:async()=>new Response("PRIVATE_MARKER",{status,headers:{"x-ratelimit-remaining":"0"}})});
  await assert.rejects(bad.findCompany({name:"PRIVATE_MARKER"}),e=>e.reason===reason&&!e.message.includes("PRIVATE_MARKER"));
 }
 for(const status of [404,422]){
  const empty=githubSource({fetch:async()=>new Response(null,{status})});
  assert.equal(await empty.findCompany({domain:"empty.example"}),null);
 }
`,
    ]),
);
console.log("GitHub dataset lookup, limits and failure classification passed");
