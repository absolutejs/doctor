import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-whatsapp-cloud":
      process.env.DISPATCH_WHATSAPP_CLOUD_SPEC ?? "0.3.3",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "whatsapp.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as wa from "@absolutejs/dispatch-whatsapp-cloud";
const calls=[];

const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};


import {createHmac} from "node:crypto";
let id="wamid.1";
const messaging=wa.createWhatsAppCloudAdapter({phoneNumberId:"123",graphVersion:"v27.0",templateLanguage:"en_US",accessToken:"offline",fetch:async(url,init)=>{calls.push({url,init});return Response.json({messages:[{id}]})}});
const message={tenant:"test",to:{transport:"whatsapp",address:"+12025550100"},content:{kind:"template",id:"reminder",variables:{"2":"second","1":"first"}},idempotencyKey:"fixture:one"};
await assert.rejects(messaging.send(message));
assert.equal(calls.length,0);
const dispatcher=createDispatcher({messaging,protection,onError:()=>{}});
const send=overrides=>dispatcher.messaging({...message,idempotencyKey:"fixture:"+crypto.randomUUID(),...overrides});
assert.equal((await send({})).id,id);
assert.equal(calls.length,1);
assert.equal(calls[0].url,"https://graph.facebook.com/v27.0/123/messages");
assert.equal(calls[0].init.redirect,"error");
const payload=JSON.parse(calls[0].init.body);
assert.equal(payload.to,"12025550100");
assert.deepEqual(payload.template.components[0].parameters.map(p=>p.text),["first","second"]);
await assert.rejects(send({sendAt:""}));
await assert.rejects(send({content:{...message.content,variables:{"2":"gap"}}}));
assert.equal(calls.length,1);
id=" ";
await assert.rejects(send({}));
assert.equal(calls.length,2);
const query=new URLSearchParams({"hub.mode":"subscribe","hub.challenge":"challenge","hub.verify_token":"fixture"});
assert.equal(wa.verifyWhatsAppChallenge(query,"wrong"),null);
assert.equal(wa.verifyWhatsAppChallenge(query,"fixture"),"challenge");
const sign=raw=>"sha256="+createHmac("sha256","offline").update(raw).digest("hex");
const body=(id,timestamp)=>Buffer.from(JSON.stringify({object:"whatsapp_business_account",entry:[{changes:[{field:"messages",value:{metadata:{phone_number_id:"123"},statuses:[{id,timestamp,recipient_id:"12025550100",status:"read"}]}}]}]}));
const raw=body("m","1700000000");
const decode=(b,s=sign(b),number="123")=>wa.decodeWhatsAppWebhook(b,s,"offline",number);
assert.equal(decode(raw)[0].occurredAt,1700000000000);
assert.deepEqual(decode(raw,sign(raw),"234"),[]);
assert.throws(()=>decode(body("changed","10"),sign(raw)),/signature/);
for(const bad of [body(" ","10"),body(123,"10"),body("m","9".repeat(320))])assert.throws(()=>decode(bad),/message ID or timestamp/);
`,
    );
    run(root, ["whatsapp.mjs"]);
  },
);
console.log(
  "WhatsApp protected templates, challenge, signature, scope and delivery checks passed",
);
