import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-fcm": process.env.DISPATCH_FCM_SPEC ?? "0.5.3",
    "@absolutejs/dispatch": "0.14.6",
    "google-auth-library": "10.9.1",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "adapter.test.mjs"),
      `
import assert from "node:assert/strict";

import {createDispatcher} from "@absolutejs/dispatch";
import {mock,test} from "bun:test";
import {EventEmitter} from "node:events";
test("protected FCM",async()=>{
const requests=[];
let project="fixture",authorized=false,tokens=0;
const request=(url,options,callback)=>{
 const req=new EventEmitter();
 req.end=body=>{
 requests.push({url,options,body:JSON.parse(body)});
 const res=Object.assign(new EventEmitter(),{complete:true,statusCode:200});
 callback(res);
 res.emit("data",Buffer.from(JSON.stringify({name:"projects/"+project+"/messages/123"})));
 res.emit("end");
 req.emit("close");
 };
 return req;
};
mock.module("node:https",()=>({request}));
assert.equal((await import("node:https")).request,request);
assert.equal((await import("https")).request,request);
const {createFcmAdapter,validateFcmMessage}=await import("@absolutejs/dispatch-fcm");
const auth={getClient:async()=>({getAccessToken:async()=>{tokens++;return {token:"fixture-token"}}})};
const options={projectId:project,auth};
assert.throws(()=>createFcmAdapter({...options,fetch:()=>{}}),/offline/);
const adapter=createFcmAdapter(options);
assert.equal(adapter.nativeRoute,"fcm:fixture");
const message={to:"device",body:"notice",tenant:"test"};
const topic={to:"/topics/ops",metadata:{targetType:"topic"}};
assert.throws(()=>validateFcmMessage({...message,...topic,to:"/topics/"}));
assert.equal(validateFcmMessage({...message,...topic}),true);
await assert.rejects(adapter.send(message));
await assert.rejects(createDispatcher({synthetic:true,push:adapter,onError:()=>{}}).push(message));
assert.equal(tokens,0);
const records=new Map();
const protection={
 tenant:"test",account:"fixture",cutover:"test",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,
 native:{authorizeAudience:async()=>authorized,capture:{save:async(a,r)=>records.set(a.businessKey,r),load:async a=>records.get(a.businessKey)}},
 verifyAcceptance:async(a,r)=>JSON.stringify(records.get(a.businessKey))===JSON.stringify(r)
};
const client=createDispatcher({protection,push:adapter,onError:()=>{}});
let count=0;
const send=extra=>client.push({...message,idempotencyKey:"test:"+ ++count,...extra});

await assert.rejects(send({...topic,to:"/topics/"}));
await assert.rejects(send({metadata:{validateOnly:false}}));
await assert.rejects(send({data:{absolutePushReceipt:"x"}}));
await assert.rejects(send({body:"界".repeat(24000)}));
assert.equal(tokens,0);
await assert.rejects(send(topic));
assert.equal(requests.length,0);
authorized=true;
await assert.rejects(send(topic),/suppressed/);
assert.equal(requests.length,0);
const receipt=await send({data:{count:3}});
assert.equal(receipt.id,"projects/fixture/messages/123");
assert.equal(requests[0].url,"https://fcm.googleapis.com/v1/projects/fixture/messages:send");
assert.equal(requests[0].options.headers.authorization,"Bearer fixture-token");
const sent=requests[0].body.message;
assert.equal(sent.token,"device");
assert.equal(sent.data.count,"3");
assert.equal(sent.data.absolutePushReceipt,receipt.push.key);
project="different";
await assert.rejects(send({}));
assert.equal(requests.length,2);
});`,
    );
    run(root, ["test", "./adapter.test.mjs"]);
  },
);
console.log(
  "FCM normalized topic, authorization, receipt and project binding passed",
);
