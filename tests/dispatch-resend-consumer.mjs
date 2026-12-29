import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-resend": process.env.DISPATCH_RESEND_SPEC ?? "0.10.4",
    resend: "6.18.0",
    "@absolutejs/execution": "0.18.2",
    standardwebhooks: "1.0.0",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "resend.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as resend from "@absolutejs/dispatch-resend";
const calls=[];
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};


import {Resend} from "resend";
import {Webhook} from "standardwebhooks";
import {randomBytes} from "node:crypto";
const client=new Resend("re_offline");
const requests=[];
Object.defineProperty(client,"post",{value:async(path,body,options)=>{
 requests.push({path,body,options});
 return {data:{id:"mail"}};
}});
const email=resend.createResendAdapter({client});
const message={from:"sender@example.test",to:"reader@example.test",subject:"notice",text:"hello"};
await assert.rejects(email.send(message),/Dispatch authorization/);
const dispatcher=createDispatcher({email,protection,onError:()=>{}});
await assert.rejects(dispatcher.email({...message,from:" ",tenant:"test",idempotencyKey:"fixture:blank"}));
assert.equal(requests.length,0);
await dispatcher.email({...message,replyTo:"reply@example.test",tenant:"test",idempotencyKey:"fixture:valid"});
assert.equal(requests[0].body.reply_to,"reply@example.test");
assert.equal(requests[0].path,"/emails");
const credential={adapterAlias:"RESEND_API_KEY",mode:"provider-sdk",destination:"https://api.resend.com",value:"fixture"};
const context={tenantId:"test",effectId:"fx",idempotencyKey:"key",effect:"email.send",destination:credential.destination,credentials:[credential]};
const driver=resend.createResendEffectAdapterDriver(protection,key=>{assert.equal(key,"fixture");return client});
await assert.rejects(driver.execute(message,{...context,destination:"https://other.test"}));
const result=await driver.execute(message,context);
assert.equal(requests.length,2);
assert.deepEqual(requests[1].body.tags,[{name:"abs_effect",value:"fx"}]);
assert.match(requests[1].options.idempotencyKey,/^[a-f0-9]{64}$/);
const reference=driver.reconciliationReference(result,context);
assert.deepEqual(reference,{provider:"resend",resourceId:"mail"});
const effect={effectId:"fx",reconciliationReference:{adapterId:driver.adapterId,...reference}};
let queries=0;
const query=resend.createResendEffectQueryDriver(()=>({emails:{get:async id=>{
 queries++;
 return {data:{id,created_at:"2026-01-01T00:00:00Z",last_event:"sent",tags:requests[1].body.tags}};
}}}));
const ctx={credential,signal:new AbortController().signal};
await assert.rejects(query.query(effect,{...ctx,signal:AbortSignal.abort()}));
assert.equal(queries,0);
assert.equal((await query.query(effect,ctx)).status,"resolved");
await assert.rejects(query.query({...effect,effectId:"different"},ctx));
const payload=JSON.stringify({type:"email.delivered",created_at:"2026-01-01T00:00:00Z",data:{email_id:"mail",tags:{abs_effect:"fx"}}});
const webhookSecret="whsec_"+randomBytes(32).toString("base64"),now=new Date(),id="event";
const input={tenantId:"test",webhookSecret,payload,headers:{id,timestamp:String(Math.floor(+now/1000)),signature:new Webhook(webhookSecret).sign(id,now,payload)}};
assert.equal(resend.verifyResendEffectWebhook(input).effectId,"fx");
assert.throws(()=>resend.verifyResendEffectWebhook({...input,payload:payload+" "}));
let row,record,attempt;
const verified=resend.createVerifiedResendAdapter({account:"fixture",credential:async()=>"offline",capture:{save:async(a,r)=>{record=r;attempt=a},load:async()=>record},fixture:{synthetic:true,respond:async req=>{
 if(req.body) row={...JSON.parse(req.body),id:"abc"};
 return Buffer.from(JSON.stringify(req.body?{id:"abc"}:row));
}}});
const protectedClient=createDispatcher({email:verified.adapter,protection:{...protection,retriesDisabled:verified.retriesDisabled,verifyAcceptance:verified.verifyAcceptance},onError:()=>{}});
const receipt=await protectedClient.email({...message,tenant:"test",idempotencyKey:"fixture:verified"});
assert.equal(receipt.id,"abc");
assert.equal((await verified.lookup(attempt)).id,"abc");
row.subject="changed";
assert.equal(await verified.verifyAcceptance(attempt,receipt),false);
`,
    );
    run(root, ["resend.mjs"]);
  },
);
console.log(
  "Resend SDK serialization, execution, query, webhook and capture checks passed",
);
