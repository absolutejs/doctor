import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/dispatch-postmark":
      process.env.DISPATCH_POSTMARK_SPEC ?? "0.3.3",
    postmark: "5.1.0",
    "@absolutejs/dispatch": "0.14.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "postmark.mjs"),
      `
import assert from "node:assert/strict";
import {createDispatcher} from "@absolutejs/dispatch";
import * as postmark from "@absolutejs/dispatch-postmark";
const calls=[];
const protection={
 tenant:"test",account:"fixture",cutover:"fixture",
 ledger:{durable:true,execute:(_,run)=>run("fixture")},
 authorize:async()=>true,approve:async ctx=>({...ctx,authorizationId:crypto.randomUUID(),expiresAt:Date.now()+30000}),
 preferences:{verify:async()=>true},retriesDisabled:async()=>true,verifyAcceptance:async()=>true
};

let code=0,count=0;
const client={sendEmail:async args=>{calls.push(args);return {MessageID:"fixture",ErrorCode:code}}};
const email=postmark.createPostmarkAdapter({client,defaultFrom:"sender@example.test",messageStream:"outbound"});
const message={tenant:"test",to:["one@example.test","two@example.test"],subject:"Notice",text:"hello"};
await assert.rejects(email.send(message),/Dispatch authorization/);
const dispatcher=createDispatcher({email,protection,onError:()=>{}});
const send=extra=>dispatcher.email({...message,idempotencyKey:"fixture:"+ ++count,...extra});
await assert.rejects(send({from:"  "}));
await assert.rejects(send({headers:{Bcc:"other@example.test"}}));
await assert.rejects(send({to:"one@example.test,two@example.test"}));
assert.equal(calls.length,0);
const result=await send({metadata:{tag:"notice",keep:"yes",ignore:2},cc:"cc@example.test",headers:{"X-Trace":"fixture"}});
assert.equal(result.id,"fixture");
assert.deepEqual(calls.shift(),{From:"sender@example.test",To:message.to.join(","),Subject:"Notice",TextBody:"hello",Cc:"cc@example.test",MessageStream:"outbound",Headers:[{Name:"X-Trace",Value:"fixture"}],Tag:"notice",Metadata:{keep:"yes"}});
for(const [value,hint] of [[406,"person"],[401,"sender"],[10,"credentials"],[429,"busy"]]){
 code=value;
 await assert.rejects(send({}),e=>e.cause instanceof postmark.PostmarkSendError&&e.cause.dispatchFailure===hint);
}
assert.equal(calls.length,4);
`,
    );
    run(root, ["postmark.mjs"]);
  },
);
console.log(
  "Postmark explicit recipients, sender, metadata and health classification passed",
);
