import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--voice",
  {
    "@absolutejs/voice": process.env.VOICE_RECORD_SPEC ?? "0.4.0",
    "@absolutejs/media": process.env.MEDIA_SPEC ?? "0.0.1-beta.30",
    elysia: "2.0.0-rc.1",
  },
  ({ check }) => {
    for (const name of [
      "createVoiceCampaign",
      "createVoiceCampaignRoutes",
      "createVoiceTwilioCampaignDialer",
      "createVoiceTelnyxCampaignDialer",
      "createVoicePlivoCampaignDialer",
      "managedVoiceCampaigns",
      "voiceCarrierGateway",
    ]) {
      const checks = check(
        "import {" +
          name +
          " as api} from '@absolutejs/voice';api({synthetic:true})",
        ["--voice", "--production"],
        1,
      );
      assert(
        checks.some(
          (c) => c.id.includes("/campaigns/" + name) && c.status === "fail",
        ),
        name,
      );
    }
    const campaign = check(
      "import {managedVoiceCampaigns as calls} from '@absolutejs/voice'; calls({ledger:db,gateway:carrier,identity:async()=>{},authorize:async()=>{},permission:async()=>{},review:async()=>{},maxConcurrent:3,maxStartsPerMinute:5})",
      ["--voice", "--production"],
    );
    assert(
      campaign.some(
        (c) =>
          c.id.includes("/campaigns/managedVoiceCampaigns") &&
          c.status === "skip",
      ),
    );
    const valid = check(
      "import {createFFmpegNoiseSuppressor as create} from '@absolutejs/media';create({timeoutMs:8000,maxBytes:65536})",
      ["--media", "--production"],
    );
    assert(
      valid.some(
        (c) =>
          c.id.includes("/recordings/createFFmpegNoiseSuppressor") &&
          c.status === "ok",
      ),
    );
    for (const [pkg, api, options] of [
      ["voice", "createVoiceSession", "{recording:{store:legacy}}"],
      ["voice", "managedVoiceRecordings", "{maxRetentionMs:0}"],
      ["voice", "createVoiceMemoryRecordingStore", "{synthetic:true}"],
      ["voice", "createVoiceS3RecordingStore", "{synthetic:true}"],
      [
        "voice",
        "createTwilioMediaStreamBridge",
        "{recording:{synthetic:true,store:fixture}}",
      ],
      ["voice", "redactVoiceRecording", "{synthetic:true}"],
      ["media", "createFFmpegNoiseSuppressor", "{timeoutMs:61000}"],
      ["media", "createFFmpegNoiseSuppressor", "{maxBytes:99999999}"],
    ]) {
      const result = check(
        "import {" +
          api +
          "} from '@absolutejs/" +
          pkg +
          "';" +
          api +
          "(" +
          options +
          ")",
        ["--" + pkg, "--production"],
        1,
      );
      assert(
        result.some(
          (c) => c.id.includes("/recordings/" + api) && c.status === "fail",
        ),
      );
    }
  },
);
