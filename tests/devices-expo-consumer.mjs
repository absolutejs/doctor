import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/devices-expo": process.env.DEVICES_EXPO_SPEC ?? "0.0.18",
    "@absolutejs/devices": "0.7.5",
  },
  ({ root, run }) =>
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {createTestDeviceAdapter} from "@absolutejs/devices/testing";
import {createExpoDevicesBridgeHost, createExpoWebViewDeviceAdapter} from "@absolutejs/devices-expo/bridge";
const controller=createTestDeviceAdapter();
const listeners=new Map();
const emit=(key,payload)=>listeners.get(key)?.(payload);
const host=await createExpoDevicesBridgeHost(controller.adapter,emit);
let requests=0;
const adapter=createExpoWebViewDeviceAdapter({
 on(key,callback){
  assert(!listeners.has(key));
  listeners.set(key,callback);
  return ()=>{assert(listeners.delete(key))};
 },
 async request(method,args){
  if(method==="devices.lifecycle.takeRestoredOperations"){
   requests++;
   if(requests===1)throw Error("offline");
   if(requests===2)return [{id:"",operation:{}}];
   const payload={id:"event",operation:{plugin:"fixture",method:"pick",success:true}};
   emit("devices.lifecycle.restoredOperation",payload);
   return [payload];
  }
  return host.request(method,args);
 }
},["clipboard"]);
try{
 const events=[];
 const subscribe=()=>adapter.lifecycle.onRestoredOperation(value=>events.push(value));
 await assert.rejects(subscribe(),/offline/);
 assert.equal(listeners.size,0);
 await assert.rejects(subscribe(),/id must be/);
 assert.equal(listeners.size,0);
 const stop=await subscribe();
 assert.equal(events.length,1);
 await stop();
 await stop();
 assert.equal(listeners.size,0);
 await adapter.clipboard.writeText("example");
 assert.equal(await adapter.clipboard.readText(),"example");
 assert.equal(adapter.camera,undefined);
 await adapter.storage.set("theme","dark");
 assert.equal(await adapter.storage.get("theme"),"dark");
 await assert.rejects(host.request("devices.unknown",{}));
}finally{await host.close()}
`,
    ]),
);
console.log(
  "Expo bridge listener recovery, deduplication and capability checks passed",
);
