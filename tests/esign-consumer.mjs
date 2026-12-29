import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--esign",
  {
    "@absolutejs/esign": process.env.ESIGN_SPEC ?? "0.1.3",
    "@absolutejs/linked-providers": "0.1.0",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "esign.mjs"),
      `
import assert from "node:assert/strict";
import {linkedESignProvider,providerToken,requestProvider,resolveESignProvider,reconcileSignatureRequest,validateRequest,validateReturnUrl} from "@absolutejs/esign";
import {createESignHealthChecks} from "@absolutejs/esign/health";
const request={title:"Example",reference:"r1",returnUrl:"https://app.test/done",documents:[{id:"doc",name:"sample.pdf",bytes:new TextEncoder().encode("%PDF-fixture")}],signers:[{id:"one",name:"Example",email:"one@example.test"}],fields:[{documentId:"doc",signerId:"one",page:1,x:0,y:0,width:20,height:10}]};
validateRequest(request);
assert.throws(()=>validateRequest({...request,fields:[]}),{code:"invalid_input"});
assert.throws(()=>validateRequest({...request,fields:[{...request.fields[0],page:0}]}),{code:"invalid_input"});
assert.throws(()=>validateReturnUrl("http://app.test/return"));
const input={provider:"example",ownerRef:"user",bindingId:"selected"};
let bindingId="other",grantId="grant",reads=0;
const resolver={mode:"synthetic",resolveCredential:async()=>({connectorProvider:"example",ownerRef:"user",bindingId,grantId,externalAccountId:"test"}),getAccessToken:async()=>{reads++;return {accessToken:"fixture"}}};
const provider={id:"example",async getRequest(id){return {id,reference:"r1",provider:this.id,status:"pending",signers:[]}}};
await assert.rejects(linkedESignProvider(resolver,input,()=>provider),{code:"unauthorized"});
bindingId="selected";
await assert.rejects(linkedESignProvider(resolver,input,()=>({id:"other"})),{code:"invalid_response"});
const linked=await linkedESignProvider(resolver,input,(_,token)=>({...provider,token:()=>providerToken(token)}));
assert.equal(await linked.token(),"fixture");
grantId="new";
await assert.rejects(linked.token(),/account changed/);
assert.equal(reads,1);
const resolved=resolveESignProvider([provider],"example");
assert.equal((await reconcileSignatureRequest(resolved,"req","r1")).status,"pending");
await assert.rejects(reconcileSignatureRequest(resolved,"req",""),{code:"invalid_response"});
const c=new AbortController();
let calls=0;
const timer=setTimeout(()=>c.abort(),1000);
try{
 await assert.rejects(requestProvider("example","https://provider.test",{signal:c.signal,method:"POST"},{timeoutMs:5,fetch:async(_,init)=>{
  calls++;assert.equal(init.redirect,"error");
  return new Promise((_,reject)=>init.signal.addEventListener("abort",()=>reject(init.signal.reason),{once:true}));
 }}),{name:"TimeoutError"});
 assert.equal(calls,1);
}finally{clearTimeout(timer)}
await assert.rejects(requestProvider("example","https://provider.test",{},{fetch:async()=>new Response("private",{status:429})}),e=>e.code==="rate_limited"&&!e.message.includes("private"));
assert.equal(createESignHealthChecks({graceMs:0}).length,6);
`,
    );
    run(root, ["esign.mjs"]);
  },
);
console.log(
  "eSign selection, grant continuity, request fields, reconciliation and timeout passed",
);
