import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--replay",
  {
    "@absolutejs/replay": process.env.REPLAY_SPEC ?? "0.7.3",
    "@absolutejs/health": "0.7.0",
    rrweb: "2.1.1",
    "@happy-dom/global-registrator": "20.11.1",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {GlobalRegistrator} from "@happy-dom/global-registrator";
import {createRecorder,createReplayController} from "@absolutejs/replay/recorder";
import {assembleReplay,createReplayPlayer,findReplayGaps} from "@absolutejs/replay/player";
import {replayIncidentWindow} from "@absolutejs/replay";
const noop=createRecorder({project:"fixture",upload(){assert.fail()}});
await noop.stop();
GlobalRegistrator.register();
try{
let emit,releases=0;
const sent=[];
const gate=Promise.withResolvers();
const record=config=>{assert.equal(config.maskAllInputs,true);emit=config.emit;return ()=>{releases++}};
const r=createRecorder({project:"fixture",chunkMaxEvents:1,record,upload:async chunk=>{
sent.push(chunk);
if(sent.length===1){await gate.promise;throw Error("offline")}
},onError(){throw Error("observer")}});
emit({timestamp:100,type:2,data:{}});
const stop=Promise.all([r.stop(),r.stop()]);
await Bun.sleep(0);
gate.resolve();
await stop;
emit({timestamp:200,type:3,data:{}});
await r.flush();
assert.deepEqual(sent.map(x=>x.seq),[0,0]);
assert.equal(releases,1);
assert.equal(r.manifest().chunkCount,1);
const chunks=[{...sent[0],seq:2,events:[{timestamp:300,type:3,data:{}}]},sent[0]];
assert.deepEqual(findReplayGaps(chunks).missing,[1]);
const events=assembleReplay(chunks);
assert.equal(replayIncidentWindow(events,200).status,"nearby");
const calls=[];
const player=await createReplayPlayer({events,target:document.createElement("div"),autoplay:false,Replayer:class{play(t){calls.push(t)}pause(){calls.push("pause")}destroy(){calls.push("destroy")}}});
player.play(20);player.pause();player.destroy();
assert.deepEqual(calls,[20,"pause","destroy"]);
assert.throws(()=>createReplayController({project:"fixture",endpoint:"/upload",maxRingChunks:-1,recorder:{record}}),/maxRingChunks/);
let posts=0;
const controller=createReplayController({project:"fixture",endpoint:"/upload",recorder:{record},fetch:async()=>{posts++;return new Response(null,{status:204})}});
emit({timestamp:10,type:2,data:{}});
assert.equal(posts,0);
assert.equal(await controller.flush(),controller.getReplayId());
await controller.stop();
assert.equal(await controller.flush(),null);
assert.equal(posts,1);
}finally{await GlobalRegistrator.unregister()}
`,
    );
    run(root, ["check.mjs"]);
  },
);
