import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--apollo",
  {
    "@absolutejs/engagement-apollo":
      process.env.ENGAGEMENT_APOLLO_SPEC ?? "0.0.24",
    "@absolutejs/engagement": "0.0.15",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "apollo.mjs"),
      `
import assert from "node:assert/strict";
import {apolloSource} from "@absolutejs/engagement-apollo";
import {isPersonSearchPartialError} from "@absolutejs/engagement";
const queue=[];
const source=apolloSource({apiKey:"fixture",fetchImpl:async(url,init)=>{
 const next=queue.shift();
 assert.ok(next && url.includes(next[0]),"unexpected request");
 return Response.json(next[1],{status:next[2]??200});
}});
await assert.rejects(source.listActivities({limit:-1}),RangeError);
assert.deepEqual(await source.listActivities({limit:0}),[]);
queue.push(["emailer_messages",{emailer_messages:["2026-01-01T01:30:00+02:00","2025-12-31T19:00:00-05:00","2026-01-02T00:00:00Z"].map((sent_at,i)=>({id:String(i),sent_at}))}]);
assert.deepEqual((await source.listActivities({limit:1,since:"2026-01-01T00:00:00Z"})).map(x=>x.id),["1"]);
const org={name:"Example",primary_domain:"example.test",id:"a".repeat(24)};
const person={name:"Test",title:"Owner",organization:org,email:"email_not_unlocked@domain.com",personal_emails:["a@example.test","a@example.test"]};
queue.push(["people/match",{person}]);
assert.deepEqual((await source.enrichPerson({name:"Test",domain:"example.test"})).emails,["a@example.test"]);
const search=["api_search",{people:[{id:"a"},{id:"a"},{id:"b"},{id:"c"}]}];
queue.push(search,["people/match",{person:{...person,organization:null}}],["people/match",{person}]);
const result=await source.searchPeople({domain:"example.test",requireEmployerMatch:true,maxMatches:1});
assert.equal(result.revealsAttempted,2);
assert.equal(result.revealsConfirmed,2);
queue.push(search,["people/match",{person}],["people/match",{error_details:{code:"BILLING.LIMIT.CREDITS_EXHAUSTED"}},422]);
await assert.rejects(source.searchPeople({limit:2}),e=>isPersonSearchPartialError(e)&&e.result.revealsConfirmed===1&&e.result.outcomes[1].status==="rejected");
queue.push(["organizations/enrich",{organization:org}],["mixed_companies",{organizations:[org,org]}]);
assert.ok((await source.enrichCompany({domain:"example.test"})).intelligence.sourceUrl.endsWith(org.id));
assert.equal((await source.searchCompanies({name:"Example",limit:1})).companies.length,1);
assert.equal(queue.length,0);
for(const method of ["enrichCompany","searchCompanies"]){
 const c=new AbortController();
 const stopped=apolloSource({apiKey:"test",fetchImpl:async()=>{c.abort(new Error("cancelled"));return Response.json({organization:null,organizations:[]})}});
 await assert.rejects(stopped[method]({domain:"example.test",signal:c.signal}),/cancelled/);
}
`,
    );
    run(root, ["apollo.mjs"]);
  },
);
console.log(
  "Apollo activity bounds, cancellation, employer matching and reveal accounting passed",
);
