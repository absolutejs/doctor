import { withConsumer } from "./consumer.mjs";

withConsumer(
  "--package",
  {
    "@absolutejs/chat": "0.1.3",
    "@absolutejs/chat-slack": process.env.CHAT_SLACK_SPEC ?? "0.2.2",
  },
  ({ run, root }) => {
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {createSlackChatAdapter,SlackChatError} from "@absolutejs/chat-slack";
 import {syncChatPage} from "@absolutejs/chat";
 const calls=[];
 let member=true,grantOwner="owner",rate=false;
 const scopes=["channels:read","channels:history"];
 const resolver={mode:"synthetic",resolveCredential(q){
   assert.deepEqual(q,{ownerRef:"owner",bindingId:"binding",connectorProvider:"slackuser",purpose:"background_sync",requiredScopes:scopes});
   return {...q,ownerRef:grantOwner};
 },getAccessToken(grant,request){
   assert.deepEqual(request,{requiredScopes:scopes,minValidityMs:60000});
   return {accessToken:"synthetic",grantedScopes:scopes};
 }};
 const adapter=createSlackChatAdapter({ownerRef:"owner",bindingId:"binding",resolver,fetch:async (url,init)=>{
   assert.equal(init.redirect,"error");
   assert.equal(url.origin,"https://slack.com");
   const method=url.pathname.split("/").at(-1);
   calls.push(method);
   if(rate)return new Response(null,{status:429,headers:{"retry-after":"17"}});
   if(method==="conversations.info")return Response.json({ok:true,channel:{id:"C",is_member:member}});
   if(method==="users.conversations")return Response.json({ok:true,channels:[{id:"C"}]});
   assert.equal(url.searchParams.get("limit"),"15");
   const parent={type:"message",ts:"12.345678",reply_count:1};
   if(method==="conversations.history")return Response.json({ok:true,messages:[parent]});
   assert.equal(method,"conversations.replies");
   assert.equal(url.searchParams.get("ts"),parent.ts);
   return Response.json({ok:true,messages:[parent,{type:"message",ts:"12.345679",thread_ts:parent.ts}]});
 }});
 assert.equal(await syncChatPage(adapter,{}),"unsupported");
 grantOwner="someone else";
 await assert.rejects(adapter.listConversations(null),{code:"missing_slackuser_grant",status:401});
 assert.deepEqual(calls,[]);
 grantOwner="owner";
 member=false;
 await assert.rejects(adapter.listMessages("C",null),{code:"channel_outside_selection"});
 assert.deepEqual(calls,["conversations.info"]);
 member=true;
 const page=await adapter.listMessages("C",null);
 assert.deepEqual(page.items.map(m=>m.id),["12.345678"]);
 const next=await adapter.listMessages("C",page.nextCursor);
 assert.deepEqual(next.items.map(m=>m.id),["12.345679"]);
 assert.equal(next.nextCursor,null);
 await assert.rejects(adapter.listMessages("C",JSON.stringify({...JSON.parse(page.nextCursor),channel:"D"})),/Invalid Slack history cursor/);
 rate=true;
 await assert.rejects(adapter.listConversations(null),e=>e instanceof SlackChatError&&e.status===429&&e.retryAfterSeconds===17);
 `,
    ]);
  },
);
console.log(
  "Slack grant, membership, thread pagination and retry checks passed",
);
