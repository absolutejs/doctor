import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--rate-limit",
  {
    "@absolutejs/rate-limit": process.env.RATE_LIMIT_SPEC ?? "0.10.7",
    "@absolutejs/health": "0.7.0",
    elysia: "2.0.0-rc.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {Elysia} from "elysia";
import {rateLimit} from "@absolutejs/rate-limit/elysia";
import {combined,gcra,tokenBucket,memoryStore,fixedWindow,slidingWindow,validateProxy} from "@absolutejs/rate-limit/core";
import {createRateLimitHealthChecks} from "@absolutejs/rate-limit/health";
import {postgresStore,sqlStore} from "@absolutejs/rate-limit/postgres";
let now=10000;
const clock=()=>now,store=memoryStore({clock});
const policy={periodMs:1000,requestsPerPeriod:2};
for(const [key,a] of Object.entries({gcra:gcra({...policy,burst:1}),fixed:fixedWindow(policy),sliding:slidingWindow(policy),bucket:tokenBucket({capacity:2,refillPerSecond:2}),both:combined({algorithms:[fixedWindow(policy),slidingWindow(policy)]})})){
assert.equal((await a.check(store,key,now)).allowed,true);
assert.equal((await a.peek(store,key,now)).remaining,1);
assert.equal((await a.check(store,key,now)).allowed,true);
assert.equal((await a.check(store,key,now)).allowed,false);
await a.reset(store,key);
assert.equal((await a.check(store,key,now)).allowed,true);
}
validateProxy({trustedProxies:1,trustedProxyCidrs:["192.0.2.0/24"]});
assert.throws(()=>validateProxy({trustedProxies:1}));
const app=new Elysia().use(rateLimit({algorithm:fixedWindow(policy),key:()=>"tenant",store,clock,headers:"both"})).get("/",()=>"ok");
const send=()=>app.handle(new Request("http://localhost/"));
assert.equal((await send()).status,200);
assert.equal((await send()).status,200);
const denied=await send();
assert.equal(denied.status,429);
assert.equal(denied.headers.get("retry-after"),"1");
assert.equal(denied.headers.get("x-ratelimit-remaining"),"0");
assert.match(denied.headers.get("ratelimit"),/limit=2/);
now+=1000;
assert.equal((await send()).status,200);
assert.equal(createRateLimitHealthChecks({exclude:["rate_limit_hooks"]}).length,3);
await assert.rejects(postgresStore({sql:{}}).pruneExpired(100001),/limit/);
assert.throws(()=>sqlStore({},"bad-table"));
`,
    );
    run(root, ["check.mjs"]);
  },
);
