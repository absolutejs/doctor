import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--package",
  {
    "@absolutejs/demo": process.env.DEMO_SPEC ?? "0.0.1-beta.6",
    "@absolutejs/sync": "2.9.1",
    elysia: "2.0.0-rc.1",
  },
  ({ root, run }) =>
    run(root, [
      "-e",
      `
import assert from "node:assert/strict";
import {unlink} from "node:fs/promises";
import {createDemoRunner,createDemoTimeline,narrate,createElevenLabsVoiceover,withRenderCache} from "@absolutejs/demo";
import {createDeepgramAuraVoiceover, createVoiceTTSVoiceover} from "@absolutejs/demo/voiceover";
let count=0;
const voiceover=createElevenLabsVoiceover({apiKey:"fixture",outputDir:"out",cacheDir:"cache",enableLogging:false,voiceSettings:{similarityBoost:0},fetchImpl:async (url,init)=>{
assert.equal(new URL(url).searchParams.get("enable_logging"),"false");
assert.equal(JSON.parse(init.body).voice_settings.similarity_boost,0);
assert(url.includes("custom%2Fvoice"));
return new Response(String(++count));
}});
const runner=createDemoRunner({voiceover});
const script={id:"test",steps:[narrate({text:"test",voice:"custom/voice"})]};
const report=await runner.run(script);
assert.equal(report.status,"completed");
const artifact=createDemoTimeline(report).find(e=>e.type==="voiceover").artifact;
await runner.run(script);
assert.equal(count,1);
await unlink(artifact.path);
assert.equal((await runner.run(script)).status,"completed");
assert.equal(count,2);
const wrapper=withRenderCache(voiceover,{cacheDir:"wrapper"});
const input={text:"test",voice:"custom/voice"};
const cached=await wrapper.speak(input);
await unlink(cached.path);
assert.equal(await Bun.file((await wrapper.speak(input)).path).text(),"2");
assert.equal(count,2);
assert.equal((await runner.run({id:"empty",steps:[narrate({text:"  "})]})).status,"failed");
globalThis.fetch=async url=>{
assert.equal(new URL(url).searchParams.get("sample_rate"),"8000");
return new Response(new Uint8Array(16000));
};
const aura=await createDeepgramAuraVoiceover({apiKey:"fixture",outputDir:"out",sampleRateHz:8000}).speak(input);
assert.equal(aura.metadata.durationMs,1000);
const listeners=new Map();
const local=createVoiceTTSVoiceover({outputDir:"out",tts:{open:async options=>({
on(key,fn){listeners.set(key,fn);return ()=>listeners.delete(key)},
async send(text){assert.equal(text,"test");listeners.get("audio")({chunk:new Uint8Array([1,2,3]).subarray(1)})},
async close(){}
})}});
assert.deepEqual([...await Bun.file((await local.speak(input)).path).bytes()],[2,3]);
assert.equal(listeners.size,0);
`,
    ]),
);
console.log("Demo voiceover, cache recovery, runner and timeline passed");
