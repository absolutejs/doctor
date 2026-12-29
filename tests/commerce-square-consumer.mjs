import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/commerce": "0.40.1-beta.92",
    "@absolutejs/commerce-square":
      process.env.COMMERCE_SQUARE_SPEC ?? "0.1.0-beta.8",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {createSquareOAuth,refreshingAccessToken,createSquarePayments,createSquareTerminal} from "@absolutejs/commerce-square";
 const authorization=createSquareOAuth({applicationId:"app",applicationSecret:"mock",environment:"sandbox",fetchImpl:async()=>{throw Error("unexpected request")}});
 const url=new URL(authorization.authorizeUrl({state:"demo",scopes:["PAYMENTS_READ","PAYMENTS_READ"]}));
 assert.equal(url.searchParams.get("scope"),"PAYMENTS_READ");
 assert.equal(url.searchParams.get("state"),"demo");
 let now=0,refreshes=0;
 const token=refreshingAccessToken({oauth:{refresh:async()=>({accessToken:"mock"+(++refreshes)})},now:()=>now,refreshToken:"stub",renewAfterMs:5000});
 assert.deepEqual(await Promise.all([token(),token()]),["mock1","mock1"]);
 now=5000;
 assert.equal(await token(),"mock2");
 const requests=[];
 const config={environment:"sandbox",accessToken:token,fetchImpl:async(url,init)=>{
   requests.push({url,body:JSON.parse(init.body)});
   return Response.json({checkout:{id:"c",status:"PENDING",device_options:{device_id:"device"},amount_money:{amount:1,currency:"USD"}}});
 }};
 const terminal=createSquareTerminal(config);
 await terminal.startCheckout({amountCents:0,deviceId:"device",idempotencyKey:"stable",reference:"x".repeat(41)});
 assert.equal(requests[0].url,"https://connect.squareupsandbox.com/v2/terminals/checkouts");
 assert.equal(requests[0].body.checkout.amount_money.amount,1);
 assert.equal(requests[0].body.checkout.reference_id.length,40);
 assert.equal(requests[0].body.idempotency_key,"stable");
 await assert.rejects(terminal.verifyWebhook("{}","test"),{commerceFailure:"credentials"});
 const records=new Map();
 const payments=createSquarePayments({...config,locationId:"shop",store:{create:async r=>records.set(r.id,r),read:async id=>records.get(id),readByOrder:async()=>null,update:async()=>false}});
 await assert.rejects(payments.createCheckout({uiMode:"embedded"}),/embedded/);
 await assert.rejects(payments.createCheckout({mode:"subscription"}),/subscriptions/);
 assert.equal(records.size,0);
 const session=await payments.createCheckout({uiMode:"elements",lineItems:[{name:"book",amountCents:500,quantity:1}],shipping:{mode:"collect"}});
 assert.equal(records.get(session.id).status,"open");
 await assert.rejects(payments.payCheckout(session.id,{sourceId:"mock",email:"test@example.org",address:null}),{code:"ADDRESS_REQUIRED"});
 assert.equal(requests.length,1);
`,
    ]),
);
console.log("Square mock routing, refresh, terminal and checkout tests passed");
