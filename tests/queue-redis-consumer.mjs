import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--queue-redis",
  {
    "@absolutejs/queue-redis": process.env.QUEUE_REDIS_SPEC ?? "0.2.6",
    "@absolutejs/queue": "0.16.2",
    "@absolutejs/health": "0.7.0",
    elysia: "2.0.0-rc.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {adaptIORedis,createRedisJobJournal,createRedisJobStore} from "@absolutejs/queue-redis";
const calls=[];
const driver={async call(...args){assert.equal(this,driver);calls.push(args);return []},async hgetall(){assert.equal(this,driver);return {}}};
const client=adaptIORedis(driver);
const store=createRedisJobStore({client,keyPrefix:"fixture:"});
const claim=limit=>store.claimDue({limit,now:10,workerId:"worker"});
await assert.rejects(claim(-1),RangeError);
await assert.rejects(claim(1.5),RangeError);
assert.deepEqual(await claim(0),[]);
assert.equal(calls.length,0);
assert.deepEqual(await claim(2),[]);
assert.equal(calls[0][0],"EVAL");
assert.deepEqual(calls[0].slice(2),["3","fixture:due","fixture:claimed","fixture:job:","10","2","worker","0"]);
assert.equal(await store.get("missing"),undefined);
assert.equal(await store.oldestDue(10),undefined);
assert.deepEqual(calls[1],["ZRANGEBYSCORE","fixture:due","-inf","10","LIMIT","0","1"]);
assert.throws(()=>createRedisJobJournal({client,persistent:false}));
const journal=createRedisJobJournal({client,persistent:true,prefix:"journal"});
await assert.rejects(journal.commit("t","job",null,"next","mail","pending",NaN));
await assert.rejects(journal.commit("t","job","old","next","mail","leased",1,"g",NaN));
await assert.rejects(journal.scan("t","mail","pending",1,1001));
assert.equal(calls.length,2);
assert.deepEqual(await journal.scan("t","mail","pending",1,10),[]);
assert.deepEqual(calls[2].slice(2),["2","journal:{t}:jobs","journal:{t}:pending:mail","1","10"]);
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "Queue Redis installed driver translation, claim limits, journal validation and tenant indexes passed",
);
