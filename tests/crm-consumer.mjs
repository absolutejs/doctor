import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  { "@absolutejs/crm": process.env.CRM_SPEC ?? "0.0.10-alpha.20" },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {Database} from "bun:sqlite";
 import * as crm from "@absolutejs/crm";
 import {createCRMHealthChecks} from "@absolutejs/crm/health";
 const db=new Database(":memory:");
 const options={now:()=>100,retryBackoffMs:10};
 const job={userId:"u",vendor:"pipedrive",kind:"outbound.create",payload:{entityType:"contact",entity:{}},notBeforeMs:100,idempotencyKey:"stable",maxAttempts:2};
 for(const q of [crm.createInMemoryCRMSyncQueue(options),crm.createSqliteCRMSyncQueue({...options,db})]){
  const {id}=await q.enqueue(job);
  assert.equal((await q.enqueue(job)).id,id);
  assert.equal(await q.claimNext(99),null);
  assert.equal((await q.claimNext(100)).attempts,1);
  await q.markFailed(id,"retry");
  assert.equal(await q.claimNext(109),null);
  assert.equal((await q.claimNext(110)).attempts,2);
  await q.markFailed(id,"final");
  assert.equal((await q.list({status:"dead-letter"})).length,1);
  const health=createCRMHealthChecks({queue:{syncQueue:q},graceMs:0,exclude:["crm_vendor"]});
  assert.equal(health.length,4);
  const result=await health.find(c=>c.name==="crm_outbound").check();
  assert.equal(result.status,"warn");
 }
 assert.equal((await crm.createSqliteCRMSyncQueue({db}).list())[0].status,"dead-letter");
 db.close();
 const tokens=crm.createInMemoryCRMTokenStore();
 const oauth=crm.createCRMOAuthHandler({tokenStore:tokens,vendors:{hubspot:{}}});
 await assert.rejects(oauth.persist({userId:"u",vendor:"hubspot",tokenResponse:{access_token:""}}),/access_token/);
 assert.equal(await tokens.get("u","hubspot"),null);
 const runtime=crm.createCRMRuntime({tokenStore:tokens,syncQueue:crm.createInMemoryCRMSyncQueue(),adapters:{}});
 await assert.rejects(runtime.processInboundChanges(),/localEntityStore/);
 const hooks=crm.createCRMWebhookReceiver({vendors:[{vendor:"close",verify:()=>false,normalize:()=>{throw Error("unexpected normalization")}}],onChangeEvent:()=>{throw Error("unexpected event")}});
 assert.equal((await hooks.handle({vendor:"close",headers:{},rawBody:"{}"})).reason,"signature-invalid");
 await assert.rejects(crm.exportCRMContacts({},[],{concurrency:11}),/concurrency/);
 const path=crm.createVoiceLeadCapturePathway({requiredFields:["email"],optionalFields:["phone"]});
 assert.deepEqual(path.slots.map(s=>[s.id,s.required]),[["email",true],["phone",false]]);
 for(const build of [crm.createGoHighLevelCRMAdapter,crm.createPipedriveCRMAdapter]) {
   await assert.rejects(build({accessToken:"test",httpClient:async()=>{throw Error("unexpected request")}}),/requires/);
 }
`,
    ]),
);
console.log("CRM retry, SQLite, health, OAuth, webhook and Voice tests passed");
