import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--meeting-discord",
  {
    "@absolutejs/meeting-discord":
      process.env.MEETING_DISCORD_SPEC ?? "0.0.1-beta.23",
    "@absolutejs/meeting": "0.0.1-beta.21",
    "@absolutejs/health": "0.7.0",
    "@absolutejs/voice": "0.0.22-beta.685",
    "@discordjs/voice": "0.19.2",
    "discord.js": "14.27.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "discord.test.ts"),
      `
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {test,mock} from "bun:test";
import {discordCompileNativeAssets} from "@absolutejs/meeting-discord/compile";
let joined=[];
mock.module("@discordjs/voice",()=>({
 AudioPlayerStatus:{Idle:"idle"},createAudioPlayer(){},createAudioResource(){},EndBehaviorType:{AfterSilence:1},
 entersState:async conn=>conn,StreamType:{Raw:"raw"},VoiceConnectionStatus:{Ready:"ready",Disconnected:"disconnected"},
 joinVoiceChannel(input){joined.push(input.channelId);return Object.assign(new EventEmitter(),{receiver:{speaking:new EventEmitter()},destroy(){}})}
}));
const {createDiscordMeetingSourceFactory,stereoToMono}=await import("@absolutejs/meeting-discord");
test("channel scope, join cancellation, chat and cleanup",async()=>{
assert.equal(discordCompileNativeAssets[0].env,"NAPI_RS_NATIVE_LIBRARY_PATH");
assert.deepEqual(Array.from(stereoToMono(Buffer.from([1,0,3,0]))),[2,0]);
const sent=[];
const channel={guild:{id:"wrong",voiceAdapterCreator:{}},isVoiceBased:()=>true,isTextBased:()=>true,send:async text=>sent.push(text)};
const client=Object.assign(new EventEmitter(),{channels:{fetch:async()=>channel,cache:new Map()}});
const factory=createDiscordMeetingSourceFactory({client,guildId:"g",leaveWhenAloneMs:0});
const input={sessionId:"test",target:"c"};
await assert.rejects(factory(input).start(),/guild/);
channel.guild.id="g";
const pending=factory(input);
const join=pending.start();
await pending.stop();
await assert.rejects(join);
assert.deepEqual(joined,[]);
const source=factory(input);
await source.start();
assert.deepEqual(joined,["c"]);
await source.sendChat("live");
channel.isTextBased=()=>false;
await assert.rejects(source.sendChat("unavailable"));
channel.isTextBased=()=>true;
const task=source.sendChat("pending");
await source.stop();
await assert.rejects(task);
await assert.rejects(source.sendChat("late"));
assert.deepEqual(sent,["live"]);
assert.equal(client.listenerCount("messageCreate"),0);
assert.equal(client.listenerCount("voiceStateUpdate"),0);
});
`,
    );
    run(root, ["test", "discord.test.ts"]);
  },
);
console.log(
  "Discord channel scope, join cancellation, chat, cleanup and PCM passed",
);
