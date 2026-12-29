import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/commerce": "0.40.1-beta.92",
    "@absolutejs/commerce-resend":
      process.env.COMMERCE_RESEND_SPEC ?? "0.19.19-beta.10",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {createResendEmailProvider,createStrictResendSender,ResendSendError} from "@absolutejs/commerce-resend";
 const sent=[],errors=[];
 let answer={error:{statusCode:429,message:"rate limited"},data:null};
 const config={apiKey:"mock",from:"test@example.org",replyTo:["support@example.org"],client:{emails:{send:async(...args)=>{sent.push(args);return answer}}}};
 const provider=createResendEmailProvider({...config,onError:e=>errors.push(e)});
 const message={subject:"test",html:"example",to:"user@example.org",idempotencyKey:"stable"};
 await provider.send({...message,to:""});
 assert.equal(sent.length,0);
 await provider.send(message);
 assert.equal(sent[0].length,1);
 assert(!("idempotencyKey" in sent[0][0]));
 assert.deepEqual(sent[0][0].replyTo,config.replyTo);
 assert.equal(errors[0].status,429);
 assert.equal(provider[Symbol.for("@absolutejs/commerce/watched")],true);
 const send=createStrictResendSender(config);
 await assert.rejects(send({...message,idempotencyKey:""}),/required/);
 await assert.rejects(send(message),e=>e instanceof ResendSendError&&e.status===429);
 answer={data:{},error:null};
 await assert.rejects(send(message),{commerceFailure:"invalid"});
 answer={data:{id:"accepted"},error:null};
 assert.deepEqual(await send(message),{id:"accepted"});
 assert.equal(sent.length,4);
 for(const [body,options] of sent.slice(1)){
   assert.equal(options.idempotencyKey,"stable");
   assert.deepEqual(body.replyTo,config.replyTo);
 }
`,
    ]),
);
console.log("Resend mock client, failure reporting and strict retries passed");
