import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-apns": process.env.DISPATCH_APNS_SPEC ?? "0.5.3",
    "@absolutejs/dispatch": "0.14.5",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "adapter.test.mjs"),
      `
import assert from "node:assert/strict";
import {generateKeyPairSync} from "node:crypto";
import {createDispatcher} from "@absolutejs/dispatch";
import {mock,test} from "bun:test";
import {EventEmitter} from "node:events";
test("protected APNs",async()=>{
const requests=[];
let closed=false;
const fakeConnect=origin=>Object.assign(new EventEmitter(),{
 close(){closed=true},
 request(headers){
  const stream=new EventEmitter();
  stream.setEncoding=()=>{};
  stream.end=payload=>{
   requests.push({headers,origin,payload});
   stream.emit("response",{":status":200,"apns-id":headers["apns-id"]});
   stream.emit("end");
  };
  return stream;
 }
});
mock.module("node:http2",()=>({connect:fakeConnect}));
assert.equal((await import("node:http2")).connect,fakeConnect);
assert.equal((await import("http2")).connect,fakeConnect);
const {createApnsAdapter}=await import("@absolutejs/dispatch-apns");
const privateKey=generateKeyPairSync("ec",{namedCurve:"P-256"}).privateKey.export({type:"pkcs8",format:"pem"}).toString();
const options={keyId:"FIXTURE",bundleId:"org.example",teamId:"TEAM",privateKey,environment:"sandbox"};
assert.throws(()=>createApnsAdapter({...options,transport:{send:async()=>{}}}),/offline/);
const adapter=createApnsAdapter(options);
assert.equal(adapter.nativeRoute,"apns:TEAM:org.example:sandbox");
const message={to:"aabbcc",body:"text",tenant:"test"};
await assert.rejects(adapter.send(message));
await assert.rejects(createDispatcher({synthetic:true,push:adapter,onError:()=>{}}).push(message));
assert.equal(requests.length,0);
const records=new Map();
const protection={
 tenant:"test",account:"fixture",cutover:"test",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,
 native:{capture:{save:async(a,r)=>records.set(a.businessKey,r),load:async a=>records.get(a.businessKey)}},
 verifyAcceptance:async(a,r)=>JSON.stringify(records.get(a.businessKey))===JSON.stringify(r)
};
const client=createDispatcher({protection,push:adapter,onError:()=>{}});
let count=0;
const send=extra=>client.push({...message,idempotencyKey:"test:"+ ++count,...extra});
const receipt=await send({});
assert.equal(receipt.id,requests[0].headers["apns-id"]);
await send({metadata:{contentAvailable:true}});
assert.equal(requests[0].origin,"https://api.development.push.apple.com");
assert.equal(requests[0].headers[":path"],"/3/device/aabbcc");
assert.equal(requests[0].headers["apns-topic"],"org.example");
assert.equal(requests[1].headers["apns-priority"],"5");
assert.equal(JSON.parse(requests[1].payload).aps["content-available"],1);
assert(requests[0].headers.authorization===requests[1].headers.authorization);
await assert.rejects(send({body:"🌍".repeat(1024)}));
await assert.rejects(send({metadata:{priority:7}}));
await assert.rejects(send({metadata:{id:"untrusted"}}));
assert.equal(requests.length,2);
adapter.dispose();
assert(closed);
});`,
    );
    run(root, ["test", "./adapter.test.mjs"]);
  },
);
console.log(
  "APNs native permit, route, token reuse, payload and cleanup passed",
);
