import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/devices-capacitor":
      process.env.DEVICES_CAPACITOR_SPEC ?? "0.8.7",
    "@absolutejs/devices": "0.7.5",
    "@capacitor/core": "8.5.0",
    "@capacitor/push-notifications": "8.1.2",
  },
  ({ root, run }) =>
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {createCapacitorPushNotificationsCapability as make} from "@absolutejs/devices-capacitor/push-notifications";
import {createCapacitorSecureStorage,createCapacitorDeviceAdapter} from "@absolutejs/devices-capacitor";
const capacitor={getPlatform:()=>"ios",isNativePlatform:()=>true,isPluginAvailable:()=>true};
const events=[],listeners=new Map(),late=Promise.withResolvers();
let slow=true;
const pushNotifications={
 checkPermissions:async()=>({receive:"granted"}),
 addListener:async(key,callback)=>{
 if(slow&&key==="registrationError")await late.promise;
 listeners.set(key,callback);
 return {remove:async()=>{assert(listeners.delete(key))}};
 },
 register:async()=>listeners.get("registration")({value:" fixture "}),
 unregister:async()=>events.push("native")
};
const push=make({bindings:{capacitor,pushNotifications},registrationTimeoutMs:25,
onRegistration:async result=>events.push(result),onUnregistration:async()=>events.push("backend")});
await assert.rejects(push.enable(),/timed out/);
await push.disable();
late.resolve();
await Bun.sleep(0);
assert.equal(listeners.size,0);
slow=false;
events.length=0;
assert.equal(await push.enable(),undefined);
await push.disable();
assert.deepEqual(events,[{platform:"apns",token:"fixture"},"backend","native"]);
assert.equal(listeners.size,0);
assert.throws(()=>createCapacitorDeviceAdapter({storagePrefix:""}),/prefix/i);
const writes=[];
const vault=createCapacitorSecureStorage({prefix:"test.",plugin:{
 acquireLease:async()=>({leaseId:"lease"}),releaseLease:async input=>writes.push(input),
 set:async input=>writes.push(input)
}});
await assert.rejects(vault.withLock("key",async()=>{await vault.set("key","fixture");throw Error("retry")}),/retry/);
await vault.set("key","next");
assert.deepEqual(writes,[{key:"test.key",value:"fixture",leaseId:"lease"},{key:"test.key",leaseId:"lease"},{key:"test.key",value:"next"}]);
`,
    ]),
);
console.log(
  "Capacitor registration, timeout cleanup and secure storage leases passed",
);
