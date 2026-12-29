import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--meeting",
  {
    "@absolutejs/meeting": process.env.MEETING_SPEC ?? "0.0.1-beta.22",
    "@absolutejs/health": "0.7.0",
    "@absolutejs/voice": "0.0.22-beta.685",
    elysia: "2.0.0-beta.6",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "meeting.mjs"),
      `
import assert from "node:assert/strict";
import {createMeetingManager,createBufferMeetingSource,createBufferMeetingSourceFactory,createMeeting} from "@absolutejs/meeting";
import {createMeetingHealthChecks} from "@absolutejs/meeting/health";
const format={channels:2,container:"raw",encoding:"pcm_s16le",sampleRateHz:44100};
const options={format,pcm:new Uint8Array(708),chunkMs:2};
const input={sessionId:"id",target:"fixture"};
const factory=createBufferMeetingSourceFactory(options);
const source=factory(input);
assert.notEqual(source,factory(input));
assert.throws(()=>createBufferMeetingSource({...options,pcm:new Uint8Array(3)}));
const done=Promise.withResolvers();
const lengths=[];
source.on("end",()=>done.resolve());
source.on("audio",({chunk})=>lengths.push(chunk.byteLength));
await source.start();
await done.promise;
assert.deepEqual(lengths,[352,352,4]);
const stt={kind:"stt",open:()=>({close:async()=>{},on:()=>()=>{},send:async()=>{}})};
const began=Promise.withResolvers(),resume=Promise.withResolvers();
let joins=0;
const manager=createMeetingManager({stt,source:()=>({...factory(input),start:async()=>{joins++;began.resolve();await resume.promise;throw Error("failed join")}})});
const first=manager.start(input);
await began.promise;
const results=Promise.allSettled([first,manager.start(input)]);
await assert.rejects(manager.start({...input,target:"other"}),/different target/);
resume.resolve();
assert.deepEqual((await results).map(x=>x.status),["rejected","rejected"]);
assert.equal(joins,1);
assert.equal(manager.list().length,0);
const meeting=await createMeeting({source:createBufferMeetingSource({...options,participants:[{id:"p"}],pcm:new Uint8Array()}),sessionId:"case",stt});
const ended=Promise.withResolvers();
meeting.on("end",()=>ended.resolve());
await meeting.start();
await ended.promise;
assert.equal(meeting.getParticipants()[0].id,"p");
assert.equal(meeting.capabilities.canSpeak,false);
assert(createMeetingHealthChecks().some(c=>c.name==="meeting_join"));
`,
    );
    run(root, ["meeting.mjs"]);
  },
);
console.log(
  "Meeting PCM pacing, join retries, target isolation, roster and health passed",
);
