import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-smsboosting":
      process.env.DISPATCH_SMSBOOSTING_SPEC ?? "0.5.4",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "smsboosting.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as smsboosting from "@absolutejs/dispatch-smsboosting";
const calls=[];
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};

const id="987654321012345678",number="12025550100";
let data={status:0,success:1,fail:0,array:[[number,id]]};
const options={account:"fixture",password:"offline",baseUrl:"https://example.test/gateway",fetch:async(url,init)=>{
 calls.push({url,init});return Response.json(data);
}};
const messaging=smsboosting.createSmsBoostingAdapter(options);
const message={tenant:"test",to:{transport:"sms",address:"+"+number},content:{kind:"text",text:"hello"},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
assert.equal(calls.length,0);
const dispatcher=createDispatcher({messaging,protection,onError:()=>{}});
assert.equal((await dispatcher.messaging(message)).id,id);
assert.equal(calls[0].url.pathname,"/gateway/sendsms");
assert.equal(calls[0].init.redirect,"error");
const client=smsboosting.createSmsBoostingClient(options);
const input={numbers:number,content:"hello"};
assert.equal(await client.send(input),id);
data={...data,fail:1};
assert.deepEqual(await client.sendBatch([input,{...input,numbers:"12025550101"}]),{accepted:[{number,id}],failed:1});
data={status:-10};
await assert.rejects(client.send(input),e=>messaging.isFailoverEligible(e));
data={status:0,balance:"0",gift:[1]};
await assert.rejects(messaging.capabilities.readiness.inspect(),/Invalid SMSBoosting balance/);
data={status:0,Balance:0,Gift:"1.50"};
assert.equal((await client.getBalance()).gift,"1.50");
data={status:0,array:[[id,number,20261202100203,3]]};
assert.equal((await client.getReports([id]))[0].status,"3");
data={status:0,cnt:1,array:[[id,number,20261202100203,"5L2g5aW9"]]};
assert.equal((await client.receive(0))[0].text,"你好");
data={status:0,jobid:id};
assert.equal(await client.createJob({...input,job:"test",numbersrc:0}),id);
const events=[];
const managed={scope:{provider:"smsboosting",account:"fixture",stream:"reports",tenant:"test"},
 admit:async(p,a,entries)=>{assert.equal(a,"fixture");events.push(...entries)},
 drain:async(p,fn)=>{await fn(events.shift().value);return 1}};
const handler=smsboosting.createSmsBoostingReportHandler({managed,account:"fixture",verify:req=>req.headers.has("x-fixture")});
const put=async(array,auth=true)=>(await handler(new Request("https://example.test",{method:"PUT",headers:auth?{"x-fixture":"ok"}:{},body:JSON.stringify({type:"report",cnt:array.length,array})}))).status;
const row=[id,number,20261202100203,0,"ok"];
assert.equal(await put([row],false),401);
assert.equal(await put([row,[id,number,20260230100203,0,"ok"]]),400);
assert.equal(events.length,0);
assert.equal(await put([row]),200);
const drained=[];
assert.equal(await smsboosting.drainSmsBoostingReports({managed,onEvent:e=>drained.push(e)}),1);
assert.equal(drained[0].status,"sent");
assert.equal(drained[0].messageId,id);
`,
    );
    run(root, ["smsboosting.mjs"]);
  },
);
console.log(
  "SMSBoosting protected SMS, credit checks, exact IDs, batch and reports passed",
);
