import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-infobip":
      process.env.DISPATCH_INFOBIP_SPEC ?? "0.5.3",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "infobip.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as infobip from "@absolutejs/dispatch-infobip";
const calls=[];
const options={apiKey:"fixture",baseUrl:"tenant.example.test",fetch:async(url,init)=>{
 assert.equal(init.headers.authorization,"App fixture");
 calls.push({url,init});
 return Response.json({messages:[{messageId:"result"}]});
}};
const messaging=infobip.createInfobipAdapter({...options,validateBeforeSend:true,defaultSenders:{sms:"alerts"}});
const message={tenant:"test",to:{address:"+12025550100",transport:"sms"},content:{kind:"text",text:"fixture"},idempotencyKey:"fixture:send"};
await assert.rejects(async()=>messaging.send(message),/Dispatch authorization/);
assert.equal(calls.length,0);
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};
const dispatch=createDispatcher({messaging,protection,onError:()=>{}});
assert.equal((await dispatch.messaging(message)).id,"result");
assert.deepEqual(calls.map(x=>x.url),["https://tenant.example.test/resource-management/1/messages/validate","https://tenant.example.test/messages-api/1/messages"]);
assert.equal(calls[0].init.body,calls[1].init.body);
assert.equal(JSON.parse(calls[1].init.body).messages[0].sender,"alerts");
assert.equal(calls[1].init.redirect,"error");
calls.length=0;
await assert.rejects(()=>dispatch.messaging({...message,idempotencyKey:"fixture:ext",extensions:{infobip:{channel:"MMS"}}}));
assert.equal(calls.length,0);
const ops=infobip.createInfobipOperationsClient(options);
await ops.createBrand({name:"A"});
await ops.inspectBrand("a/b");
await ops.createCampaign({name:"B"});
await ops.inspectCampaign("c?d");
await ops.registerCampaign("c/d");
await ops.requestNumber({country:"US"});
assert.deepEqual(calls.map(x=>x.init.method),["POST","GET","POST","GET","POST","POST"]);
assert.deepEqual(calls.map(x=>new URL(x.url).pathname),["/number-registration/1/brands","/number-registration/1/brands/a%2Fb","/number-registration/1/campaigns","/number-registration/1/campaigns/c%3Fd","/number-registration/1/campaigns/c%2Fd/registrations","/resources/1/requests"]);
const provider="infobip";
const events=[];
const managed={scope:{provider,account:"fixture",stream:"orders",tenant:"test"},
 admit:async(p,a,entries)=>{assert.equal(p,provider);assert.equal(a,"fixture");events.push(...entries)},
 drain:async(p,fn,limit)=>{assert.equal(p,provider);assert.equal(limit,1);await fn(events.shift().value);return 1}};
const handler=infobip.createInfobipWebhookHandler({managed,verify:h=>h.get("account")});
const post=async(data,account="fixture")=>(await handler(new Request("https://example.test",{method:"POST",headers:{account},body:JSON.stringify(data)}))).status;
const inbound={messageId:"in",from:"sender",receivedTimestamp:1785585600000,text:"hello"};
const seen={messageId:"m",seenAt:"2026-08-01T12:00:00Z"};
assert.equal(await post(inbound,"other"),401);
assert.equal(await post({messages:[inbound,{}]}),400);
assert.equal(await post({messages:[inbound],results:[seen]}),400);
assert.equal(events.length,0);
assert.equal(await post({results:[seen,inbound]}),202);
assert.equal(events[0].id,"m:unknown:0");
const drained=[];
for(let i=0;i<2;i++)assert.deepEqual(await infobip.drainInfobipWebhookInbox({managed,onEvent:e=>drained.push(e),limit:1}),{claimed:1,completed:1});
assert.equal(drained[0].status,"read");
assert.equal(drained[1].occurredAt,inbound.receivedTimestamp);
assert.equal(drained[1].kind,"inbound");
`,
    );
    run(root, ["infobip.mjs"]);
  },
);
console.log(
  "Infobip validation, operations, scoped batches and seen receipts passed",
);
