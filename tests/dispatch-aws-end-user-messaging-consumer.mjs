import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-aws-end-user-messaging":
      process.env.DISPATCH_AWS_END_USER_MESSAGING_SPEC ?? "0.5.3",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "aws.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as aws from "@absolutejs/dispatch-aws-end-user-messaging";
const calls=[];
const client={send:async cmd=>{calls.push(cmd.input);return {MessageId:"result"}}};
const messaging=aws.createAwsEndUserMessagingAdapter({client});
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
assert.equal(calls.shift().DestinationPhoneNumber,message.to.address);
await assert.rejects(()=>dispatch.messaging({...message,idempotencyKey:"fixture:ext",extensions:{aws:{}}}));
assert.equal(calls.length,0);
const readiness=aws.inspectAwsEndUserMessagingReadiness;
assert.equal((await readiness({client})).ready,false);
assert.equal((await readiness({client,configurationSetName:"alerts",originationIdentity:"pool",protectConfigurationId:"protect"})).ready,true);
assert.equal(calls.splice(0).length,3);
const manager=aws.createAwsEndUserMessagingRegistrationManager(client);
await manager.create({RegistrationType:"fixture"});
await manager.inspect("r");
await manager.putFields("r",{a:{choices:["A"]},b:{text:"B"},c:{attachmentId:"C"}});
await manager.submit("r");
assert.deepEqual(calls,[{RegistrationType:"fixture"},{RegistrationIds:["r"]},...["SelectChoices","TextValue","RegistrationAttachmentId"].map((k,i)=>({FieldPath:"abc"[i],RegistrationId:"r",[k]:[["A"],"B","C"][i]})),{RegistrationId:"r",AwsReview:false}]);
const provider="aws-end-user-messaging";
const events=[];
const managed={scope:{provider,account:"fixture",stream:"orders",tenant:"test"},
 admit:async(p,a,entries)=>{assert.equal(p,provider);assert.equal(a,"fixture");events.push(...entries)},
 drain:async(p,fn,limit)=>{assert.equal(p,provider);assert.equal(limit,1);await fn(events.shift().value);return 1}};
const handler=aws.createAwsEndUserMessagingEventHandler({managed,verify:h=>h.get("account")});
const post=async(data,account="fixture")=>(await handler(new Request("https://example.test",{method:"POST",headers:{account},body:JSON.stringify(data)}))).status;
const payload={id:"e",detail:{messageId:"m",timestamp:1785585600000,eventType:"TEXT_DELIVERED"}};
assert.equal(await post(payload,"other"),401);
assert.equal(await post({detail:payload.detail}),400);
assert.equal(await post({...payload,time:"invalid"}),400);
assert.equal(events.length,0);
assert.equal(await post(payload),202);
assert.equal(events[0].receivedTime,false);
const drained=[];
assert.equal(await aws.drainAwsEndUserMessagingEventInbox({managed,onEvent:e=>drained.push(e),limit:1}),1);
assert.equal(drained[0].occurredAt,payload.detail.timestamp);
assert.equal(drained[0].status,"delivered");
`,
    );
    run(root, ["aws.mjs"]);
  },
);
console.log(
  "AWS protected SMS, readiness, registration and scoped delivery passed",
);
