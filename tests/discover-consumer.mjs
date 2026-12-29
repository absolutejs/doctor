import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  { "@absolutejs/discover": process.env.DISCOVER_SPEC ?? "0.4.4" },
  ({ root, run }) =>
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {discoverContacts,discoverContactsWithEvidence,withCache,partitionDiscoveryEvidence} from "@absolutejs/discover";
const input={company:"Fixture",domain:"fixture.test",limit:1};
let now=0,reads=0,searches=0;
const source=withCache({name:"demo",findPeople:async()=>{
 reads++;
 return [{company:"Fixture",domain:"fixture.test",fullName:"Test Person",source:"fixture",confidence:90}];
}},{ttlMs:10,now:()=>now});
const deps={sources:[source],search:async()=>{searches++;return []},extract:async()=>"[]"};
const [a,b]=await Promise.all([discoverContacts(input,deps),discoverContactsWithEvidence(input,deps)]);
assert.equal(reads,1);
assert.equal(searches,0);
assert.equal(b.status,"ok");
a[0].fullName="changed";
assert.equal((await source.findPeople(input))[0].fullName,"Test Person");
now=10;
await source.findPeople(input);
assert.equal(reads,2);
const controller=new AbortController();
const reason=Error("cancelled");
let downstream=false;
await assert.rejects(discoverContacts({...input,signal:controller.signal},{sources:[
 {name:"first",findPeople:async()=>{controller.abort(reason);return []}},
 {name:"second",findPeople:async()=>{downstream=true;return []}}
]}),err=>err===reason);
assert(!downstream);
const end=new AbortController();
await assert.rejects(discoverContactsWithEvidence({...input,signal:end.signal},{
 maxQueries:1,search:async()=>[{title:"Fixture",url:"https://fixture.test",snippet:"example"}],
 extract:async()=>{end.abort(reason);return "[]"}
}),err=>err===reason);
const parts=[];
for await (const batch of partitionDiscoveryEvidence([{id:"fixture",url:"https://fixture.test",title:"Example",excerpts:["abc🌍def"],retrievedAt:"2026-01-01"}],async group=>Array.from(group[0].excerpts[0]).length<=4))parts.push(batch[0].excerpts[0]);
assert.deepEqual(parts,["abc🌍","def"]);
`,
    ]),
);
console.log(
  "Discover cancellation, seed precedence, cache isolation and evidence splitting passed",
);
