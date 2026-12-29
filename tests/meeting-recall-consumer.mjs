import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--meeting-recall",
  {
    "@absolutejs/meeting-recall":
      process.env.MEETING_RECALL_SPEC ?? "0.0.1-beta.20",
    "@absolutejs/meeting": "0.0.1-beta.21",
    "@absolutejs/health": "0.7.0",
    "@absolutejs/voice": "0.0.22-beta.685",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "recall.mjs"),
      `
import assert from "node:assert/strict";
import {createRecallClient,createRecallMeetingSource,createRecallMeetingSourceFactory,estimateMp3DurationMs} from "@absolutejs/meeting-recall";
const options={apiKey:"fixture",meetingUrl:"https://meet.test/call",websocketUrl:"wss://app.test/realtime"};
const gate=Promise.withResolvers(),requests=[];
const client=createRecallClient({apiKey:"fixture",region:"eu-central-1",fetchImpl:async(url,init)=>{
 requests.push([url,init.method]);
 if(url.endsWith("/bot/")){
 assert.equal(JSON.parse(init.body).meeting_url,options.meetingUrl);
 return gate.promise;
 }
 return Response.json({id:"late"});
}});
const factory=createRecallMeetingSourceFactory({websocketUrl:options.websocketUrl,client});
const source=factory({sessionId:"id",target:options.meetingUrl});
const joins=Promise.allSettled([source.start(),source.start()]);
const stops=Promise.all([source.stop(),source.stop()]);
gate.resolve(Response.json({id:"late"}));
await stops;
assert.deepEqual((await joins).map(x=>x.status),["rejected","rejected"]);
assert.deepEqual(requests,[["https://eu-central-1.recall.ai/api/v1/bot/","POST"],["https://eu-central-1.recall.ai/api/v1/bot/late/leave_call/","POST"]]);
await assert.rejects(source.sendChat("late"));
const controller=new AbortController();
controller.abort();
let cancelled=false;
const inline=createRecallMeetingSource({...options,signal:controller.signal,fetchImpl:async(_,init)=>{
 cancelled=init.signal.aborted;
 init.signal.throwIfAborted();
 return Response.json({id:"unexpected"});
}});
await assert.rejects(inline.start());
assert(cancelled);
const poll=Promise.withResolvers(),response=Promise.withResolvers();
const resumed=createRecallMeetingSource({...options,botId:"known",reconnect:{backoffMs:1},fetchImpl:async()=>{poll.resolve();return response.promise}});
let ends=0;
resumed.on("end",()=>ends++);
await resumed.start();
resumed.notifySocketClosed();
await poll.promise;
resumed.notifySocketOpen();
response.resolve(Response.json({id:"known",status_changes:[{code:"done"}]}));
await Bun.sleep(15);
assert.equal(ends,0);
resumed.ingest({event:"bot.done"});
assert.equal(ends,1);
assert.equal(estimateMp3DurationMs(new Uint8Array(1600)),100);
`,
    );
    run(root, ["recall.mjs"]);
  },
);
console.log(
  "Recall region, cancellation, concurrent joins, late leave and heartbeat recovery passed",
);
