import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-vonage": process.env.DISPATCH_VONAGE_SPEC ?? "0.6.4",
    "@absolutejs/compliance": "0.14.0",
    "@absolutejs/health": "0.7.0",
    "@vonage/server-sdk": "3.29.0",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "vonage.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as vonage from "@absolutejs/dispatch-vonage";
const calls=[];

let businessKey;
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>{businessKey=ctx.businessKey;return {...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}},
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};


import {Vonage} from "@vonage/server-sdk";
import {createVonageReadinessHealthCheck} from "@absolutejs/dispatch-vonage/health";
import {createHash,createHmac} from "node:crypto";
const applicationId="00000000-0000-4000-8000-000000000001",webhookUrl="https://example.test/events",apiKey="offline";
const sdk=new Vonage({applicationId,privateKey:"offline-only"});
const messages=sdk.messages;
messages.sendPostRequest=async(url,body)=>{calls.push({url,body});return {data:{message_uuid:"m"}}};
messages.sendPatchRequest=async(url,body)=>{calls.push({url,body});return {data:{}}};
const client={messages};
const messaging=vonage.createVonageAdapter({applicationId,apiKey,client,defaultFrom:{sms:"+12025550199"},webhookUrl,ttl:60});
const message={tenant:"test",to:{transport:"sms",address:"+12025550100"},content:{kind:"text",text:"hello"},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
assert.equal(calls.length,0);
const dispatcher=createDispatcher({messaging,protection,onError:()=>{}});
assert.equal((await dispatcher.messaging(message)).id,"m");
assert.equal(calls.length,1);
assert.equal(calls[0].body.to,"12025550100");
assert.equal(calls[0].body.webhook_url,webhookUrl);
assert.match(calls[0].body.client_ref,/^[a-f0-9]{64}$/);
assert.equal(calls[0].body.client_ref,businessKey);
assert.equal(calls[0].body.ttl,60);
const control=vonage.createVonageMessageController(client);
await control.markWhatsAppRead("m");
await control.revokeRcsMessage("m");
assert.deepEqual(calls.slice(1).map(x=>x.body.status),["read","revoked"]);
const resource=id=>({id,status:"approved",reasons:[id]});
const reg=vonage.createVonageRegistrationManager({brands:{retrieve:async()=>resource("brand")},campaigns:{retrieve:async()=>resource("campaign")},numbers:{listForCampaign:async()=>["12025550100"],linkToCampaign:async(b,c,x)=>resource(x.number)}});
const target={brandId:"brand",campaignId:"campaign",requireLinkedNumber:true};
assert.equal((await reg.inspect(target)).ready,true);
for(const k of ["brandId","campaignId"]){
 const report=await reg.inspect({...target,[k]:"wrong"});
 assert.equal(report.ready,false);
 assert(!report.diagnostics.includes(target[k]));
}
await assert.rejects(reg.linkNumber("brand","campaign",{number:"0012025550100",country:"US"}),/E.164/);
assert.equal((await reg.linkNumber("brand","campaign",{number:"+12025550100",country:"US"})).id,"12025550100");
const rcs=vonage.createVonageRcsCapabilityManager({getDeviceCapabilities:async(a,n)=>{assert.equal(n,"12025550100");return {features:["RICHCARD"]}}});
await assert.rejects(rcs.inspect("agent","+0123456789"),/E.164/);
assert.equal((await rcs.inspect("agent","+12025550100")).reachable,true);
const hook={address:webhookUrl,httpMethod:"POST"};
const ready={applicationId,inboundWebhookUrl:webhookUrl,statusWebhookUrl:webhookUrl,client:{applications:{getApplication:async()=>({id:applicationId,capabilities:{messages:{version:"v1",webhooks:{inboundUrl:hook,statusUrl:hook}}}})}},assertions:{carrierRegistrationApproved:true,consentPolicyInstalled:true,durableInboxInstalled:true,optOutWorkflowTested:true,signedWebhooksEnabled:true}};
assert.equal((await vonage.checkVonageMessagingReadiness(ready)).ready,true);
assert.equal((await createVonageReadinessHealthCheck(ready).check()).status,"pass");
await assert.rejects(vonage.checkVonageMessagingReadiness({...ready,statusWebhookUrl:"https://example.test/other"}),/status-webhook/);
const rawBody=JSON.stringify({channel:"sms",message_uuid:"m",timestamp:new Date().toISOString(),status:"delivered",from:"12025550199",to:"12025550100"});
const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const token=encode({alg:"HS256",typ:"JWT"})+"."+encode({api_key:apiKey,application_id:applicationId,iss:"Vonage",iat:Math.floor(Date.now()/1000),jti:"fixture",payload_hash:createHash("sha256").update(rawBody).digest("hex")});
const authorization="Bearer "+token+"."+createHmac("sha256","offline-token").update(token).digest("base64url");
const received=[];
const processor=vonage.createVonageWebhookProcessor({synthetic:true,inbox:vonage.createMemoryWebhookInboxStore(),handler:e=>received.push(e),resolveAccount:()=>({apiKey,applicationIds:[applicationId],signatureSecrets:["offline-token"]})});
await assert.rejects(processor.process({authorization,rawBody:rawBody+" "}));
await processor.process({authorization,rawBody});
await processor.process({authorization,rawBody});
assert.equal(received.length,1);
assert.equal(received[0].status,"delivered");
`,
    );
    run(root, ["vonage.mjs"]);
  },
);
console.log(
  "Vonage SDK routing, carrier identity, RCS, readiness and signed delivery passed",
);
