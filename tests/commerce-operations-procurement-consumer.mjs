import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/commerce-operations-procurement":
      process.env.COMMERCE_OPERATIONS_PROCUREMENT_SPEC ?? "0.2.4",
  },
  ({ run, root }) =>
    run(root, [
      "-e",
      `
 import assert from "node:assert/strict";
 import {createHttpProcurementAdapter as create,buildCxmlOrderRequest as xml,buildX12,procurementDigest} from "@absolutejs/commerce-operations-procurement";
 const order=xml({buyerCookie:"b",currency:"USD",deliverTo:"A&B",orderId:"order",sharedSecret:"synthetic",supplierDomain:"s",items:[{quantity:2,unitPrice:"2.50",description:"book",supplierPartId:"id"}]});
 assert(order.includes('deploymentMode="test"'));
 assert(order.includes('A&amp;B'));
 assert(order.includes('<Total><Money currency="USD">5.00</Money></Total>'));
 assert.throws(()=>buildX12([]));
 const payload=buildX12([["ST",850,"a*b~"]]);
 assert.equal(payload,"ST*850*ab~");
 const doc={payload,idempotencyKey:"stable",reference:"po",kind:"x12-850",contentType:"application/edi-x12"};
 const options={id:"vendor",url:"https://vendor.example/order"};
 assert.throws(()=>create({...options,statusUrl:"https://other.example/status"}));
 assert.equal((await create(options).inspect(doc)).state,"unsupported");
 const receipt={...doc,digest:await procurementDigest(doc),status:"accepted",externalId:"result",metadata:{private:true}};
 const requests=[];
 const client=create({...options,statusUrl:"https://vendor.example/status",fetchImpl:async(url,init)=>{
  requests.push(init.method);
  assert.equal(init.redirect,"error");
  assert.equal(new Headers(init.headers).get("Idempotency-Key"),"stable");
  if(init.method==="POST")throw Error("lost reply");
  assert.equal(init.cache,"no-store");
  return Response.json(receipt);
 }});
 await assert.rejects(client.transmit({...doc,idempotencyKey:"a b"}),/idempotency/);
 await assert.rejects(client.transmit(doc));
 assert.deepEqual(await client.inspect(doc),{state:"matched",result:{externalId:"result",status:"accepted"}});
 assert.equal((await client.inspect({...doc,payload:"changed"})).state,"conflict");
 assert.deepEqual(requests,["POST","GET","GET"]);
`,
    ]),
);
console.log("Procurement builders and receipt recovery passed");
