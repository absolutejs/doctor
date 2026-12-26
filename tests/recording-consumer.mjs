import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--voice",
  {
    "@absolutejs/voice": process.env.VOICE_RECORD_SPEC ?? "0.16.0",
    "@absolutejs/media": process.env.MEDIA_SPEC ?? "0.0.1-beta.30",
    elysia: "2.0.0-rc.1",
  },
  ({ check }) => {
    for (const [name, from] of [
      ["managedVoiceRouting", "/spend"],
      ["managedVoiceMemory", ""],
      ["applyBrowserNoiseSuppression", ""],
      ["createMicrophoneCapture", "/client"],
      ["managedVoiceHandoffs", ""],
      ["voiceHandoffReceiver", ""],
      ["twilioHandoffControl", ""],
      ["createVoiceTransferCallTool", ""],
      ["createVoiceWebhookHandoffAdapter", ""],
      ["managedVoiceWorkflows", ""],
      ["managedVoiceWorkflowConsole", ""],
      ["managedVoiceWorkflowWebhook", ""],
      ["voiceWorkflowVendor", ""],
      ["createVoiceOpsTaskWorker", ""],
      ["createVoiceLinearIssueSink", ""],
      ["recordVoiceRuntimeOps", ""],
      ["installVoiceWorkflowFixtures", ""],
      ["managedVoiceDiagnostics", ""],
      ["managedVoiceDiagnosticRoutes", ""],
      ["createVoiceDiagnosticsRoutes", ""],
      ["createVoiceTraceHTTPSink", ""],
      ["applyVoiceDataRetentionPolicy", ""],
      ["createVoiceIncidentBundleRoutes", ""],
      ["createVoiceRAGTool", ""],
      ["createVoiceAssistantMemoryHandle", ""],
      ["createVoiceDrizzleAssistantMemoryStore", "/drizzle"],
      ["createCachedTTS", ""],
      ["createOpenAIVoiceAssistantModel", ""],
      ["createVoiceProviderRouter", ""],
    ]) {
      const checks = check(
        "import {" +
          name +
          " as route} from '@absolutejs/voice" +
          from +
          "';route({synthetic:true})",
        ["--voice", "--production"],
        1,
      );
      assert(
        checks.some(
          (c) => c.id.includes("/" + name + "/") && c.status === "fail",
        ),
      );
    }
    const providers = check(
      "import {managedVoiceProviders} from '@absolutejs/voice/spend';managedVoiceProviders({ledger:{}})",
      ["--voice", "--production"],
      1,
    );
    assert(
      providers.some(
        (c) => c.id.includes("/managedVoiceProviders/") && c.status === "fail",
      ),
    );

    for (const name of [
      "voice",
      "managedBrowserVoice",
      "createVoiceSession",
      "createVoiceLiveMonitorRoutes",
    ]) {
      const checks = check(
        "import {" +
          name +
          " as f} from '@absolutejs/voice';f({synthetic:true})",
        ["--voice", "--production"],
        1,
      );
      assert(
        checks.some(
          (c) => c.id.includes("/recordings/" + name) && c.status === "fail",
        ),
        name,
      );
    }
    const interruption = check(
      "import {managedBrowserVoice} from '@absolutejs/voice';managedBrowserVoice({reconcileInterruption:false})",
      ["--voice", "--production"],
      1,
    );
    assert(
      interruption.some(
        (c) =>
          c.status === "fail" &&
          JSON.stringify(c).includes("reconcileInterruption"),
      ),
    );
    const capture = check(
      "import {managedBrowserVoice} from '@absolutejs/voice';managedBrowserVoice({capture:{}})",
      ["--voice", "--production"],
      1,
    );
    assert(
      capture.some(
        (c) =>
          c.status === "fail" && JSON.stringify(c).includes("capture.consume"),
      ),
    );
    const managed = check(
      "import {voice} from '@absolutejs/voice';voice({browser:authority})",
      ["--voice", "--production"],
      0,
    );
    assert(
      managed.some(
        (c) => c.id.includes("/recordings/voice") && c.status === "skip",
      ),
    );

    for (const name of [
      "createVoiceCampaign",
      "createVoiceCampaignRoutes",
      "createVoiceTwilioCampaignDialer",
      "createVoiceTelnyxCampaignDialer",
      "createVoicePlivoCampaignDialer",
      "managedVoiceCampaigns",
      "voiceCarrierGateway",
      "syntheticCampaignGateway",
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
    for (const api of [
      "managedVoiceInbound",
      "createVoicePhoneAgent",
      "createVoiceTelephonyWebhookRoutes",
      "createVoiceTelephonyWebhookHandler",
      "createTwilioVoiceRoutes",
      "createTelnyxVoiceRoutes",
      "createPlivoVoiceRoutes",
    ]) {
      const results = check(
        "import {" +
          api +
          " as f} from '@absolutejs/voice';f({synthetic:true})",
        ["--voice", "--production"],
        1,
      );
      assert(
        results.some(
          (c) => c.id.includes("/inbound/" + api) && c.status === "fail",
        ),
        api,
      );
    }
    const live =
      "import {managedVoiceInbound as service} from '@absolutejs/voice';service({tenant:'t',account:'a',provider:'twilio',secret:secret,answerURL:'https://voice.test/a',webhookURL:'https://voice.test/h',streamURL:'wss://voice.test/s',ledger:db,authorize:async()=>true,resolve:async()=>{},approve:async()=>{},apply:async()=>{},verifyResult:async()=>true,review:async()=>true,open:async()=>{},live:()=>true,";
    const operations =
      "operations:{credential:token,contract:async()=>{},current:async()=>true,budget:tx=>billing(tx),alert:async()=>{},statement:async()=>{}}";
    for (const config of [
      "verifySpend:async()=>true",
      operations.replace("statement:async()=>{}", ""),
      operations.replace("budget:tx=>billing(tx),", ""),
      operations + ",transport:fetch",
    ]) {
      const result = check(
        live + config + "})",
        ["--voice", "--production"],
        1,
      );
      assert(
        result.some(
          (c) =>
            c.id.includes("/inbound/managedVoiceInbound") &&
            c.status === "fail",
        ),
        config,
      );
    }
    const readyInbound = check(live + operations + "})", [
      "--voice",
      "--production",
    ]);
    assert(
      readyInbound.some(
        (c) =>
          c.id.includes("/inbound/managedVoiceInbound") && c.status === "skip",
      ),
    );
    const campaign = check(
      "import {managedVoiceCampaigns as calls} from '@absolutejs/voice'; calls({ledger:db,gateway:carrier,identity:async()=>{},authorize:async()=>{},permission:async()=>{},review:async()=>{},operations:{alert:async()=>{},overdueMs:60000},maxConcurrent:3,maxStartsPerMinute:5})",
      ["--voice", "--production"],
    );
    assert(
      campaign.some(
        (c) =>
          c.id.includes("/campaigns/managedVoiceCampaigns") &&
          c.status === "skip",
      ),
    );
    const carrier =
      "import {voiceCarrierGateway as gateway} from '@absolutejs/voice';gateway({account:'example',from:'number',tenant:'t',terms:'terms',instructions:'endpoint',credential:token,carrier:'plivo',maximumMicros:100,maximumSeconds:60,expires:2000000000000,bindingAllInCeiling:true,";
    for (const bad of [
      "webhookURL:'http://example.invalid/',statement:async()=>{},plivoMapping:async()=>{}",
      "webhookURL:'https://example.invalid/',statement:async()=>{}",
      "webhookURL:'https://example.invalid/',plivoMapping:async()=>{}",
    ]) {
      const failures = check(
        carrier + bad + "})",
        ["--voice", "--production"],
        1,
      );
      assert(
        failures.some(
          (c) =>
            c.id.includes("/campaigns/voiceCarrierGateway") &&
            c.status === "fail",
        ),
      );
    }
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
