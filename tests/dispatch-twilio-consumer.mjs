import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-twilio": process.env.DISPATCH_TWILIO_SPEC ?? "0.10.6",
    "@absolutejs/compliance": "0.14.0",
    "@absolutejs/health": "0.7.0",
    twilio: "6.0.2",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "twilio.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as twilio from "@absolutejs/dispatch-twilio";
const calls=[];

const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};


const sid="SM"+"1".repeat(32),accountSid="AC"+"2".repeat(32),messagingServiceSid="MG"+"3".repeat(32),statusCallbackUrl="https://example.test/hooks";
const client={messages:{create:async input=>{calls.push(input);return {sid}}}};
const messaging=twilio.createTwilioAdapter({accountSid,messagingServiceSid,statusCallbackUrl,client});
const message={tenant:"test",to:{transport:"sms",address:"+12025550100"},content:{kind:"text",text:"hello"},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
assert.equal(calls.length,0);
const dispatcher=createDispatcher({messaging,protection,onError:()=>{}});
assert.equal((await dispatcher.messaging(message)).id,sid);
assert.equal(calls.length,1);
assert.equal(calls[0].messagingServiceSid,messagingServiceSid);
const result=async()=>({sid:"SM"+"9".repeat(32),status:"canceled"});
const manager=twilio.createTwilioScheduledMessageManager({messages:()=>({fetch:result,update:result})});
for(const action of ["inspect","cancel"])await assert.rejects(manager[action](sid),/invalid scheduled/);
const store=twilio.createMemoryTwilioLifecycleStore();
const event=MessageStatus=>twilio.parseTwilioWebhookEvent({MessageSid:sid,AccountSid:accountSid,MessageStatus});
const queued=event("queued");
await store.release(queued.eventId,(await store.begin(queued)).claimToken);
await store.begin(event("delivered"));
assert.deepEqual(await store.claimPending(),[]);
for(const s of [store,twilio.createMemoryTwilioEventStreamStore()])await assert.rejects(s.claimPending(1001),/limit/);
assert.equal(twilio.checkTwilioMessagingReadiness({store,assertions:{}}).ready,false);
import sdk from "twilio";
import {createTwilioHealthChecks} from "@absolutejs/dispatch-twilio/health";
assert.equal(createTwilioHealthChecks().length,3);
const token="offline-fixture",received=[];
const shared={synthetic:true,publicUrl:statusCallbackUrl,onEvent:e=>received.push(e)};
const receive=twilio.createTwilioWebhookProcessor({...shared,store:twilio.createMemoryTwilioLifecycleStore(),resolveAccount:()=>({accountSid,authTokens:[token]})});
const params={AccountSid:accountSid,MessageSid:sid,MessageStatus:"delivered"};
const signed=(url,body,type,fields,key=token)=>new Request(url,{method:"POST",body,headers:{"content-type":type,"x-twilio-signature":sdk.getExpectedTwilioSignature(key,url,fields)}});
const form=key=>signed(statusCallbackUrl,new URLSearchParams(params),"application/x-www-form-urlencoded",params,key);
await assert.rejects(receive(form("wrong")));
assert.equal((await receive(form())).disposition,"accepted");
assert.equal((await receive(form())).disposition,"duplicate");
const stream=twilio.createTwilioEventStreamProcessor({...shared,store:twilio.createMemoryTwilioEventStreamStore(),resolveAuthTokens:()=>[token]});
const body=JSON.stringify([{data:{accountSid,messageSid:sid},id:"EZ"+"4".repeat(32),source:"twilio.messaging",specversion:"1.0",time:new Date().toISOString(),type:"com.twilio.messaging.message.delivered"}]);
const endpoint=statusCallbackUrl+"?bodySHA256="+sdk.getExpectedBodyHash(body);
const json=()=>signed(endpoint,body,"application/json",{});
await assert.rejects(stream(signed(endpoint,body+" ","application/json",{})));
assert.equal((await stream(json()))[0].disposition,"accepted");
assert.equal((await stream(json()))[0].disposition,"duplicate");
assert.equal(received.length,2);
`,
    );
    run(root, ["twilio.mjs"]);
  },
);
console.log(
  "Twilio protected send, recovery, readiness and scheduled identity passed",
);
