import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-sinch": process.env.DISPATCH_SINCH_SPEC ?? "0.7.4",
    "@absolutejs/compliance": "0.14.0",
    "@absolutejs/health": "0.7.0",
    "@sinch/sdk-core": "1.5.0",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "sinch.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as sinch from "@absolutejs/dispatch-sinch";
const calls=[];

import {createHmac} from "node:crypto";
import {createSinchReadinessHealthCheck} from "@absolutejs/dispatch-sinch/health";
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};

const settings={projectId:"project",appId:"app",ttl:3,client:{conversation:{messages:{send:async ({sendMessageRequestBody:body})=>{calls.push(body);return {message_id:"m"}}}}}};
const messaging=sinch.createSinchAdapter(settings);
const message={tenant:"test",to:{transport:"sms",address:"+12025550100"},content:{kind:"text",text:"notice"},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
const dispatch=adapter=>createDispatcher({messaging:adapter,protection,onError:()=>{}});
await assert.rejects(dispatch(sinch.createSinchAdapter({...settings,resolveRecipientIdentity:()=>"different"})).messaging(message));
assert.equal(calls.length,0);
assert.equal((await dispatch(messaging).messaging(message)).id,"m");
assert.equal(calls[0].ttl,3);
assert.equal(calls[0].app_id,"app");
let pages=0,auth=0;
const registration=sinch.createSinchRegistrationClient({keyId:"fixture",keySecret:"offline",fetch:async url=>{
 if(String(url).endsWith("/oauth2/token")){auth++;return Response.json({access_token:"fixture"})}
 if(++pages>3)throw Error("extra request");
 return Response.json({activeNumbers:[],nextPageToken:pages===2?"two":"one"});
}});
await assert.rejects(registration.numbers.list("project","campaign"),/repeated page token/);
assert.equal(pages,3);assert.equal(auth,1);
const manager=sinch.createSinchRegistrationManager(registration,"project");
await assert.rejects(manager.inspect({projectId:"other"}),/unexpected project/);
assert.throws(()=>manager.linkNumber({number:"invalid",campaignId:"campaign"}),/E.164/);
const webhookUrl="https://example.test/sinch";
const app={id:"app",channel_credentials:[{channel:"SMS",state:{status:"ACTIVE"}}]};
const triggers=["MESSAGE_DELIVERY","MESSAGE_INBOUND","EVENT_INBOUND","OPT_IN","OPT_OUT"];
const client={conversation:{app:{get:async()=>app},webhooks:{list:async()=>({webhooks:[{target:webhookUrl,secret:"fixture-secret",triggers}]})},capability:{lookup:async({lookupCapabilityRequestBody:input})=>({app_id:input.app_id,recipient:input.recipient})}}};
const ready={client,webhookUrl,appId:"app",requiredTransports:["sms"],assertions:{carrierRegistrationApproved:true,consentPolicyInstalled:true,durableInboxInstalled:true,optOutWorkflowTested:true,retentionPolicyReviewed:true}};
assert.equal((await sinch.checkSinchMessagingReadiness(ready)).ready,true);
assert.equal((await sinch.inspectSinchMessagingReadiness({...ready,requireCapabilityCallbacks:true})).ready,false);
assert.equal((await createSinchReadinessHealthCheck(ready).check()).status,"pass");
const lookup=await sinch.createSinchCapabilityManager(client,"app").lookup({address:"addr",transports:["line"]});
assert.equal(lookup.recipient.identified_by.channel_identities[0].app_id,"app");
const now=Date.now(),nonce="fixture-nonce",timestamp=String(Math.floor(now/1000)),secret="offline-sinch-secret";
const rawBody=JSON.stringify({app_id:"app",project_id:"project",event_time:new Date(now).toISOString(),message_delivery_report:{message_id:"message",channel_identity:{channel:"SMS",identity:message.to.address},status:"DELIVERED"}});
const signature=createHmac("sha256",secret).update([rawBody,nonce,timestamp].join(".")).digest("base64");
const options={synthetic:true,inbox:sinch.createMemoryWebhookInboxStore(),now:()=>now,resolveAccount:()=>({appIds:["app"],projectId:"project",signatureSecrets:[secret]})};
const intake=sinch.createSinchWebhookIntake(options);
const envelope={rawBody,accountKey:"key",headers:{signature,algorithm:"HmacSHA256",nonce,timestamp}};
await assert.rejects(intake.process({...envelope,rawBody:rawBody+" "}));
assert.equal((await intake.process(envelope)).disposition,"accepted");
const events=[];
await sinch.drainSinchWebhookInbox({...options,handler:e=>events.push(e)});
assert.equal(events.length,1);
assert.equal(events[0].kind,"delivery");
const handler=sinch.createSinchWebhookHandler({...options,resolveAccountKey:()=>"key"});
assert.equal((await handler(new Request(webhookUrl,{method:"POST",body:rawBody}))).status,401);
`,
    );
    run(root, ["sinch.mjs"]);
  },
);
console.log(
  "Sinch protected routes, registration pagination, readiness and callbacks passed",
);
