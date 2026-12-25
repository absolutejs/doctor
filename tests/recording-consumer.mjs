import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--voice",
  {
    "@absolutejs/voice": process.env.VOICE_RECORD_SPEC ?? "0.3.0",
    "@absolutejs/media": process.env.MEDIA_SPEC ?? "0.0.1-beta.30",
    elysia: "2.0.0-rc.1",
  },
  ({ check }) => {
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
