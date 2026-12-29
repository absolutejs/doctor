import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--moltsets",
  {
    "@absolutejs/engagement-moltsets":
      process.env.ENGAGEMENT_MOLTSETS_SPEC ?? "0.0.7",
    "@absolutejs/engagement": "0.0.15",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "moltsets.mjs"),
      `
import assert from "node:assert/strict";
import {createMoltsetsClient,moltsetsSource,MoltsetsRateLimitError} from "@absolutejs/engagement-moltsets";
let response;
const requests=[],events=[];
const options={apiKey:"fixture",fetch:async(url,init)=>{
 assert.equal(init.redirect,"error");
 assert.equal(new URL(url).origin,"https://api.moltsets.com");
 requests.push([url.split("/").pop(),JSON.parse(init.body)]);
 return response.clone();
},onResponse:e=>events.push(e)};
const source=moltsetsSource(options);
const client=createMoltsetsClient(options);
const org={name:"Example",domain:"example.test",employee_count:" ",revenue:" "};
const person={company:org,title:"Owner",full_name:"Test",business_email:"test@example.test",business_email_risk_score:"D"};
const ok=results=>Response.json({status:"ok",results,metadata:{records:2}});
response=ok({results:[{domain:"other.test"},org,org]});
const companies=await source.searchCompanies({domain:org.domain,limit:1});
assert.equal(companies.recordsReturned,3);
assert.equal(companies.companies.length,1);
assert.equal(companies.companies[0].employeeCount,null);
assert.equal(companies.companies[0].annualRevenue,null);
assert.equal(await source.enrichCompany({domain:org.domain}),null);
response=ok({results:[{...person,company:{}},person]});
const result=await source.searchPeople({domain:org.domain,offset:2,requireEmployerMatch:true});
assert.equal(result.revealsAttempted,0);
assert.equal(result.recordsReturned,2);
assert.equal(result.people.length,1);
assert.deepEqual(result.people[0].emails,[]);
assert.equal(requests.at(-1)[1].offset,2);
response=ok(person);
assert.equal((await source.enrichPerson({email:person.business_email})).businessEmailRisk,"D");
assert.equal(requests.at(-1)[0],"reverse_email_lookup");
assert.equal(events.length,4);
assert.equal(JSON.stringify(events).includes(person.business_email),false);
response=Response.json({status:"not_found",results:null});
for(const [method,...args] of [["getAccount"],["getBilling"],["getUsage","today"],["profileByName","Test",org.domain],["reverseLinkedin","https://linkedin.com/in/test"],["businessEmail","https://linkedin.com/in/test"],["reverseEmail",person.business_email],["searchCompanies",{}],["searchPeople",{}]]){
 assert.equal((await client[method](...args)).status,"not_found");
}
assert.equal(requests.length,13);
response=Response.json({status:["ok"],results:{}});
await assert.rejects(client.getAccount(),{code:"invalid_response"});
response=new Response("private",{status:429,headers:{"Retry-After":"12"}});
await assert.rejects(client.getBilling(),e=>e instanceof MoltsetsRateLimitError&&e.retryAfterSeconds===12&&!e.message.includes("private"));
const c=new AbortController();
const stopped=createMoltsetsClient({...options,fetch:async()=>{c.abort(new Error("cancelled"));return ok({})}});
await assert.rejects(stopped.getAccount(c.signal),/cancelled/);
`,
    );
    run(root, ["moltsets.mjs"]);
  },
);
console.log(
  "Moltsets search, risk, quota, cancellation and envelope checks passed",
);
