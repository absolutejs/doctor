import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-telnyx": process.env.DISPATCH_TELNYX_SPEC ?? "0.7.7",
    "@absolutejs/compliance": "0.14.0",
    "@absolutejs/health": "0.7.0",
    telnyx: "7.35.0",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "telnyx.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as telnyx from "@absolutejs/dispatch-telnyx";
const calls=[];

import {sign,generateKeyPairSync} from "node:crypto";
import {createTelnyxReadinessHealthCheck} from "@absolutejs/dispatch-telnyx/health";
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};


const profile="4000eba1-a0c0-4562-b3fc-2c963f66afa6",webhookUrl="https://example.test/events";
const client={messages:{send:async(body,opts)=>{calls.push({body,opts});return {data:{id:"m",type:"SMS"}}},
retrieve:async id=>({data:{id,to:[{status:"delivered"}]}}),cancelScheduled:async id=>({id})},
messagingProfiles:{retrieve:async id=>({data:{id,enabled:true,webhook_url:webhookUrl}})},
messaging:{rcs:{agents:{retrieve:async()=>({data:{agent_id:"agent",profile_id:profile,enabled:true}})},retrieveCapabilities:async phone_number=>({data:{phone_number,features:["text"]}})}}};
const messaging=telnyx.createTelnyxAdapter({accountId:"fixture",client,messagingProfileId:profile,webhookUrl});
const message={tenant:"test",to:{transport:"sms",address:"+12025550100"},content:{kind:"text",text:"hello"},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
const dispatcher=createDispatcher({messaging,protection,onError:()=>{}});
assert.equal((await dispatcher.messaging(message)).id,"m");
assert.equal(calls[0].opts.maxRetries,0);
assert.equal(calls[0].body.messaging_profile_id,profile);
const schedule=telnyx.createTelnyxScheduledMessageManager(client);
assert.equal((await schedule.inspect("m")).state,"sent");
assert.equal((await schedule.cancel("m")).state,"canceled");
const config={client,messagingProfileId:profile,webhookUrl,rcsAgentId:"agent",assertions:{carrierRegistrationApproved:true,consentPolicyInstalled:true,durableInboxInstalled:true,optOutWorkflowTested:true,rcsAgentApproved:true}};
assert.equal((await telnyx.checkTelnyxMessagingReadiness(config)).ready,true);
assert.equal((await telnyx.inspectTelnyxMessagingReadiness({...config,rcsAgentId:"other"})).ready,false);
assert.equal((await createTelnyxReadinessHealthCheck(config).check()).status,"pass");
assert.equal((await telnyx.checkTelnyxRcsCapabilities({client,agentId:"agent",phoneNumber:message.to.address})).capable,true);
let brands=0;
const manager=telnyx.createTelnyxComplianceManager({messaging10dlc:{brand:{create:async()=>{brands++;return {brandId:"b"}}},campaignBuilder:{submit:async x=>x}}});
const urls={privacyPolicyUrl:"https://example.test/privacy",termsOfServiceUrl:"https://example.test/terms"};
await assert.rejects(manager.submitA2P({brand:urls,campaign:urls}),/messageFlow/);
assert.equal(brands,0);
assert.equal((await manager.submitA2P({brand:urls,campaign:{...urls,messageFlow:"opt in"}})).campaign.brandId,"b");
const {publicKey,privateKey}=generateKeyPairSync("ed25519");
const events=[];
const options={synthetic:true,handler:e=>events.push(e),inbox:telnyx.createMemoryWebhookInboxStore(),resolveAccount:()=>({accountId:"org",messagingProfileIds:[profile],publicKeys:[publicKey.export({type:"spki",format:"pem"}).toString()]})};
const processor=telnyx.createTelnyxWebhookProcessor(options);
const rawBody=JSON.stringify({data:{id:"event",event_type:"message.finalized",occurred_at:new Date().toISOString(),payload:{id:"m",messaging_profile_id:profile,organization_id:"org",to:[{phone_number:message.to.address,status:"delivered"}],type:"SMS"}}});
const timestamp=String(Math.floor(Date.now()/1000));
const input={rawBody,timestamp,signature:sign(null,Buffer.from(timestamp+"|"+rawBody),privateKey).toString("base64")};
await assert.rejects(processor.process({...input,rawBody:rawBody+" "}));
await processor.process(input);
await processor.process(input);
await telnyx.drainTelnyxWebhookInbox(options);
assert.equal(events.length,1);
assert.equal(events[0].status,"delivered");
assert.equal((await telnyx.createTelnyxWebhookHandler(options)(new Request(webhookUrl,{method:"POST",body:rawBody}))).status,401);
`,
    );
    run(root, ["telnyx.mjs"]);
  },
);
console.log(
  "Telnyx protected SMS, registration ordering, RCS, scheduling and delivery passed",
);
