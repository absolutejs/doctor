import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--email",
  {
    "@absolutejs/email": process.env.EMAIL_SPEC ?? "0.15.4",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "mail.mjs"),
      `
import assert from "node:assert/strict";
import {createGmailMailboxReader,createGraphMailboxReader,createIMAPMailboxReader} from "@absolutejs/email/mailbox";
import {createEmailHealthChecks} from "@absolutejs/email/health";
import {syncEmailPage,buildOutgoingMime,sendGmailMessage} from "@absolutejs/email";
const scope={tenant:"test",mailbox:"fixture",provider:"gmail"};
let leases=0;
const access={...scope,authorize:async()=>true,lease:async req=>({...req,expiresAt:Date.now()+30000,secret:"fixture-"+(++leases)})};
for(const [provider,factory] of [["gmail",createGmailMailboxReader],["microsoft",createGraphMailboxReader]]){
 const calls=[];
 let answer;
 const reader=factory({access:{...access,provider},fetch:async(url,init)=>{
  calls.push(url);
  assert.equal(init.redirect,"error");
  assert.equal(init.headers.get("authorization"),"Bearer fixture-"+leases);
  return Response.json(answer(url));
 }});
 answer=()=>({messages:[{id:"one"},{id:"two"}],value:[{id:"one"},{id:"two"}]});
 await assert.rejects(reader.listMessages({maxResults:1}));
 assert.equal(calls.length,1);
 answer=url=>provider==="gmail"?{nextPageToken:"  "}:{value:[],"@odata.nextLink":url};
 await assert.rejects(reader.listMessages());
 answer=()=>provider==="gmail"?{messages:[],nextPageToken:"next"}:{value:[],"@odata.nextLink":"https://graph.microsoft.com/v1.0/me/messages?$skiptoken=next"};
 const {nextCursor}=await reader.listMessages();
 assert(nextCursor.endsWith("next"));
 await assert.rejects(reader.listMessages({cursor:nextCursor}));
 assert.equal(calls.length,4);
}
assert.equal(leases,8);
const imap=createIMAPMailboxReader({host:"fixture.invalid",username:"user",secure:false,access:{...access,provider:"imap"}});
await assert.rejects(imap.listMessages());
assert.equal(leases,8);
const message={from:"test@example.test",to:["recipient@example.test"],subject:"test",text:"fixture",messageId:"<one@example.test>"};
assert.match(buildOutgoingMime(message),/Message-ID: <one@example.test>/);
assert.throws(()=>buildOutgoingMime({...message,threadId:"thread"}));
await assert.rejects(sendGmailMessage(message,{access,ledger:{durable:false}}));
assert.equal(leases,8);
const owner={...scope,stream:"updates"};
let commits=0;
const store={durable:true,inspect:async()=>({revision:3,cursor:"123",review:false}),commit:async(s,r,page)=>{assert.deepEqual(s,owner);assert.equal(r,3);commits++;return page.cursor}};
assert.equal(await syncEmailPage(owner,store,async cursor=>{assert.equal(cursor,"123");return {cursor:"124",messages:[]}}),"124");
await assert.rejects(syncEmailPage(owner,{...store,inspect:async()=>({review:true})},async()=>{}),/review/);
assert.equal(commits,1);
assert.equal(createEmailHealthChecks().length,4);
`,
    );
    run(root, ["mail.mjs"]);
  },
);
console.log(
  "Email mailbox pagination, fresh leases, MIME, checkpoint and health checks passed",
);
