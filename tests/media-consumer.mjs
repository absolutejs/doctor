import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--media",
  {
    "@absolutejs/media": process.env.MEDIA_SPEC ?? "0.0.1-beta.33",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "media.mjs"),
      `
import assert from "node:assert/strict";
import * as m from "@absolutejs/media";
import {createMediaHealthChecks} from "@absolutejs/media/health";
const shared={phone:"fixture",items:[1,2,3]};
const report={a:shared,b:shared,c:shared};
for(const mode of ["omit","mask"]){
const copy=m.redactMediaReport(report,{mode,truncateArraysAt:2,metadataAllow:["a"]});
assert(!JSON.stringify(copy).includes("fixture"));
assert.deepEqual(copy.c.items,[1,2,{truncated:1}]);
assert.equal(copy.c.phone,mode==="mask"?"[redacted]":undefined);
}
assert.equal(shared.phone,"fixture");
const cycle=[];cycle.push(cycle);
const safe=m.redactMediaReport(cycle);
assert.equal(safe[0],safe);
const format={container:"raw",encoding:"pcm_s16le",channels:1,sampleRateHz:16000};
const pcm=new Int16Array(640);
pcm.fill(10000,0,320);
pcm.fill(1,320);
const gate=m.createEnergyGateNoiseSuppressor({attackMs:0,holdMs:0,floorAmplitudeRatio:0});
const output=new Int16Array((await gate.process({pcm,format})).bytes.buffer);
assert.equal(output[0],10000);
assert.equal(output[320],0);
class Processor{
 #open=true;
 frameSize=2;
 processFrame(data){assert(this.#open);return data}
 close(){this.#open=false}
 get open(){return this.#open}
}
const processor=new Processor();
const sdk=m.createKrispNoiseSuppressor({processor});
for(const expected of [0,4])assert.equal((await sdk.process({format,pcm:pcm.slice(0,1)})).bytes.length,expected);
await sdk.close();
assert(!processor.open);
const muted=m.applyAudioRedaction(pcm,format,[{startMs:0,endMs:1}]);
assert(muted.slice(0,32).every(v=>v===0));
assert.equal(pcm[0],10000);
assert.throws(()=>m.applyAudioRedaction(pcm,format,[{startMs:10,endMs:50}]));
assert.throws(()=>m.createFFmpegNoiseSuppressor({mode:{kind:"arnndn",modelPath:"../bad"}}));
if(Bun.which("ffmpeg")){
 const native=m.createFFmpegNoiseSuppressor({timeoutMs:5000});
 try {
 const silence=new Int16Array(16000);
 const result=await native.process({format,pcm:silence});
 assert.equal(result.bytes.length,silence.byteLength);
 assert.deepEqual(result.format,format);
 } finally {await native.close()}
}
const wire=m.createTelephonyMediaSerializer({carrier:"twilio",streamId:"test"});
const frame=wire.parse({event:"media",media:{payload:"AQID",track:"inbound"}});
assert.deepEqual(Array.from(frame.audio),[1,2,3]);
const transport=m.createMediaTransport({name:"fixture",inputFormat:format,outputFormat:format});
let calls=0;
const unsubscribe=transport.onFrame(()=>{calls++});
await transport.connect();
await transport.receive(frame);
unsubscribe();
await transport.receive(frame);
await transport.close();
assert.equal(calls,1);
assert.equal(transport.state(),"closed");
assert.equal(createMediaHealthChecks().length,6);
`,
    );
    run(root, ["media.mjs"]);
  },
);
console.log(
  "Media redaction, PCM, gate, SDK framing, telephony and transport lifecycle passed",
);
