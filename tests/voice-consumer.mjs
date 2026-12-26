import {
  voiceCases,
  extra,
  grant,
  ticket,
  speech,
  model,
} from "./voiceCases.ts";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
const versions = {
  assemblyai: "0.2.7",
  azure: "0.2.7",
  cartesia: "0.2.7",
  deepgram: "0.2.7",
  elevenlabs: "0.2.7",
  gemini: "0.2.7",
  gladia: "0.2.7",
  "google-speech": "0.2.7",
  lmnt: "0.2.7",
  neets: "0.2.7",
  openai: "0.3.7",
  "openai-whisper": "0.3.7",
  playht: "0.2.7",
  rime: "0.2.7",
  smallest: "0.2.7",
  soniox: "0.2.7",
  speechmatics: "0.2.7",
};
const spec = (name, v) =>
  process.env.VOICE_PACKS
    ? "file:" + join(process.env.VOICE_PACKS, name + ".tgz")
    : v;
const adapters = Object.fromEntries(
  Object.entries(versions).map(([name, v]) => [
    "@absolutejs/voice-" + name,
    spec("voice-" + name, v),
  ]),
);
withConsumer(
  "--voice",
  {
    ...adapters,
    "@absolutejs/voice": spec("voice", "0.16.0"),
    elysia: "2.0.0-rc.1",
    "@absolutejs/ai": "0.15.0",
    "@absolutejs/sync": "4.0.0",
  },
  ({ root, run, check }) => {
    const write = (file, text) => writeFileSync(join(root, file), text);
    const names = [
      "assemblyai",
      "azureSTT",
      "azureTTS",
      "cartesia",
      "deepgram",
      "elevenlabs",
      "gemini",
      "gladia",
      "googleSpeech",
      "googleSpeechStream",
      "lmnt",
      "neets",
      "openai",
      "openaiWhisper",
      "playht",
      "rime",
      "smallest",
      "soniox",
      "speechmatics",
    ];
    const imports = names
      .map(
        (n) =>
          "import {" +
          n +
          "} from '@absolutejs/voice-" +
          (n.startsWith("azure")
            ? "azure"
            : n.startsWith("googleSpeech")
              ? "google-speech"
              : n === "openaiWhisper"
                ? "openai-whisper"
                : n) +
          "';",
      )
      .join("\n");
    const host =
      "import {voice,createVoiceMemoryStore as memory,createVoiceSQLiteSessionStore as sqlite,createVoiceFileSessionStore as file,createVoicePostgresSessionStore as pg} from '@absolutejs/voice';";
    const prefix = imports + "\n" + host + "\n";
    const opts =
      "project:'fixture',accessToken:'PRIVATE_MARKER',apiKey:'PRIVATE_MARKER',subscriptionKey:'PRIVATE_MARKER',region:'eastus',voice:'v',userId:'PRIVATE_MARKER',speaker:'s',voiceId:'v',model:'flux'";
    function scan(body, fail = false, flags = ["--voice"]) {
      return check(prefix + body, flags, fail ? 1 : 0).filter((c) => c.source);
    }
    for (const bad of [false, true]) {
      const checks = scan(
        names
          .map(
            (n) =>
              n +
              "({" +
              (bad
                ? ""
                : n === "openaiWhisper"
                  ? "gateway:{mode:'turn',transcribe:async()=>{}},authorize:async()=>{}"
                  : opts) +
              "})",
          )
          .join(";"),
        bad,
      );
      for (const name of names) {
        const c = checks.find((c) => c.source.api === name);
        assert.equal(
          c?.status,
          bad ? "fail" : "ok",
          name + JSON.stringify(c ?? checks.slice(0, 2)),
        );
      }
    }
    const settings = (name) =>
      name === "openaiWhisper"
        ? "gateway:{mode:'turn',transcribe:async()=>{}},authorize:async()=>{}"
        : opts;
    for (const bad of [false, true]) {
      const results = scan(
        Object.entries(voiceCases)
          .map(
            ([name, [key, good, broken]]) =>
              name +
              "({" +
              settings(name) +
              "," +
              extra(name) +
              key +
              ":" +
              (bad ? broken : good) +
              "})",
          )
          .join(";"),
        bad,
      );
      for (const name of names) {
        const expected = bad ? (name === "elevenlabs" ? "warn" : "fail") : "ok";
        const match = results.filter(
          (c) => c.source.factory === name || c.source.api === name,
        );
        assert(
          match.some((c) => c.status === expected),
          name + JSON.stringify(match),
        );
      }
    }
    for (const [api, selector, input] of [
      ["neets", "neets", "fetch:async()=>{}"],
      ["googleSpeechStream", "google-speech", "transport:()=>{}"],
      ["soniox", "soniox", "webSocket:{factory(){}}"],
      ["gladia", "gladia", ""],
    ]) {
      const result = scan(api + "({" + opts + "," + input + "})", true, [
        "--voice-" + selector,
        "--production",
      ]);
      assert(result.some((c) => c.status === "fail" && c.source.api === api));
    }
    const checks = scan(
      `
    import {managedVoiceProviders,managedVoiceRouting,postgresVoiceRouteStore,postgresVoiceProviderLedger} from "@absolutejs/voice/spend"
    import {createAcousticBargeInDetector as detector} from "@absolutejs/voice"
    const router=managedVoiceRouting(host)
    router.render(${ticket},${speech.replace("8000", "7999")},()=>tts,()=>{},signal)
    router.transcribe(${ticket},${speech.replace("actor:'u'", "actor:'x'")},audio,()=>stt,signal)
    router.model(${ticket},${model.replace("32768", "32769")},signal)
    const providers=managedVoiceProviders(host)
    providers.bind(${grant},()=>adapter)
    providers.bind(${grant.replace("1000000", "1000001")},()=>adapter)
    detector({sustainedMs:600});detector({interruptionCues:[""]})
    postgresVoiceRouteStore({});postgresVoiceProviderLedger({})
    `,
      true,
    );
    for (const api of [
      "managedVoiceProviders.bind",
      "managedVoiceRouting.render",
      "managedVoiceRouting.transcribe",
      "managedVoiceRouting.model",
      "createAcousticBargeInDetector",
      "postgresVoiceRouteStore",
      "postgresVoiceProviderLedger",
    ]) {
      assert(
        checks.some((c) => c.source.api === api && c.status === "fail"),
        api,
      );
    }
    write(
      "managed.test.mjs",
      imports +
        `
    import {test,expect} from "bun:test"
    import {managedVoiceProviders,managedVoiceRouting,voiceProviderConfigDigest,installVoiceProviderFixtures} from "@absolutejs/voice/spend"
    import {createAcousticBargeInDetector} from "@absolutejs/voice"
    const providers=managedVoiceProviders({ledger:{transaction(){throw Error("No ledger IO")}}})
    const config={${opts}}
    const base=${grant}
    test("bind exact managed provider configs without opening sessions",()=>{
      for(const [provider,make] of Object.entries({${names.filter((n) => n !== "openaiWhisper").join(",")}})){

        const binding={...base,provider,configDigest:voiceProviderConfigDigest(provider,config)}
        const bind=()=>providers.bind(binding,()=>make(config))
        if(["lmnt","gladia"].includes(provider))expect(bind).toThrow()
        else {
          expect(typeof bind().open).toBe("function")
          expect(()=>providers.bind({...binding,maxOperations:1000001},()=>make(config))).toThrow()
          expect(()=>providers.bind(binding,()=>make({...config,apiKey:"different"}))).toThrow()
          const overridden={...config,baseUrl:"https://fixture.invalid"}
          expect(()=>providers.bind({...binding,configDigest:voiceProviderConfigDigest(provider,overridden)},()=>make(overridden))).toThrow()
        }
      }
    })
    test("reject invalid route plans before any ledger operation",async()=>{
      let touched=false
      const router=managedVoiceRouting({store:{transaction(){touched=true;throw Error()}}})
      const t={...${ticket},expiresAt:Date.now()+60000}
      const signal=new AbortController().signal
      await expect(router.render(t,${speech.replace("8000", "7999")},()=>{},()=>{},signal)).rejects.toThrow()
      expect(()=>router.transcribe(t,${speech.replace("actor:'u'", "actor:'x'")},new Uint8Array(2),()=>{},signal)).toThrow()
      expect(()=>router.model(t,${model.replace("32768", "32769")},signal)).toThrow()
      expect(touched).toBe(false)
    })
    test("fixture flush rules and acoustic decisions",async()=>{
      await installVoiceProviderFixtures()
      const turn={gateway:{mode:"turn",transcribe:async()=>{}},authorize:async()=>{}}
      expect(typeof openaiWhisper({...turn,maxBufferedBytes:1920000}).open).toBe("function")
      expect(()=>openaiWhisper({...turn,maxBufferedBytes:1920001})).toThrow()
      expect(()=>openaiWhisper({...turn,flushOnClose:true})).toThrow()
      expect(()=>googleSpeech({apiKey:"a",flushOnClose:true})).toThrow()
      const detector=createAcousticBargeInDetector({interruptionCues:["pause"]})
      const audio=ms=>detector.evaluate({partialText:"yes",wordCount:1,isBackchannelByText:true,turnAudio:[new Uint8Array(32*ms).fill(16)],turnAudioFormat:{container:"raw",sampleRateHz:16000,channels:1,encoding:"pcm_s16le"}})
      expect(audio(599).shouldCancel).toBe(false)
      expect(audio(600).reason).toBe("acoustic_sustained")
      expect(detector.evaluate({partialText:"pause"}).reason).toBe("text_interruption")
      expect(detector.evaluate({partialText:"yes",isBackchannelByText:true}).shouldCancel).toBe(false)
    })`,
    );
    run(root, ["test", "managed.test.mjs"]);
    const restricted = scan(
      "gladia({apiKey:'test'});neets({apiKey:'test',voiceId:'v',baseUrl:'https://fixture.invalid'})",
      true,
      ["--voice", "--production"],
    );
    for (const api of ["neets", "gladia"])
      assert(
        restricted.some((c) => c.source.api === api && c.status === "fail"),
        JSON.stringify(restricted),
      );
    const valid = scan(`
 azureSTT({token:'PRIVATE_MARKER',baseUrl:'wss://example.invalid'});
 azureTTS({token:'PRIVATE_MARKER',voice:'v',region:'eastus'});
 googleSpeech({getAccessToken:async()=>'PRIVATE_MARKER'});
 googleSpeech({accessToken:'PRIVATE_MARKER'});
 googleSpeechStream({project:'test',getAccessToken:async()=>'PRIVATE_MARKER'});
 cartesia({apiKey:'a',voice:{id:'v'}});
 cartesia({apiKey:'a',voice:{mode:'embedding',embedding:[1,2]}});
 speechmatics({jwt:'PRIVATE_MARKER'});
 deepgram({apiKey:'a',model:'nova-3',diarize:true});
 `);
    assert.equal(valid.length, 9, JSON.stringify(valid));
    assert(
      valid.every((c) => c.status === "ok"),
      JSON.stringify(valid.filter((c) => c.status !== "ok")),
    );
    const errors = scan(
      `
 azureSTT({subscriptionKey:'a'});
 azureTTS({subscriptionKey:'a',region:'r',voice:'v',outputFormat:'audio-16khz-32kbitrate-mono-mp3'});
 googleSpeech({getAccessToken:17});
 googleSpeechStream({apiKey:'test',project:'test'});
 cartesia({apiKey:'a',voice:{mode:'embedding',embedding:[]}});
 cartesia({apiKey:'a',voice:'v',outputFormat:{encoding:'pcm_alaw'}});
 deepgram({apiKey:'a',model:'nova-2',eotThreshold:0.5});
 deepgram({apiKey:'a',model:'flux',diarize:true});
 elevenlabs({apiKey:'a',voiceId:'v',outputFormat:'mp3_22050_32'});
 lmnt({apiKey:'a',voice:'v',format:'mp3'});
 neets({apiKey:'a',voiceId:'v',format:'wav'});
 playht({apiKey:'a',voice:'v'});
 rime({apiKey:'a',speaker:'v',audioFormat:'mp3'});
 smallest({apiKey:'a',voiceId:'v',sampleRate:-1});
 speechmatics({jwt:'x',baseUrl:'https://example.invalid'});
 soniox({apiKey:'a',baseUrl:'wss://user:PRIVATE_MARKER@example.invalid'});
 `,
      true,
    );
    assert.equal(
      errors.filter((c) => c.status === "fail").length,
      16,
      JSON.stringify(errors.filter((c) => c.status !== "fail")),
    );
    assert(
      scan("deepgram({apiKey:'a',model:'other'})", true, [
        "--voice-deepgram",
      ]).some((c) => c.status === "fail"),
    );
    const config =
      "path:'/voice',onComplete:async()=>{},onTurn:async()=>{},session:file({directory:'sessions'}),";
    const pcm =
      "realtimeInputFormat:{encoding:'pcm_s16le',channels:1,container:'raw',sampleRateHz:16000}";
    const good = scan(
      "voice({" +
        config +
        "stt:assemblyai({apiKey:'a'}),tts:elevenlabs({apiKey:'a',voiceId:'v'})});voice({" +
        config +
        "realtime:gemini({apiKey:'a'})," +
        pcm +
        "});",
    );
    assert(
      good.some((c) => c.source.slot === "stt" && c.status === "ok"),
      JSON.stringify(good),
    );
    assert(good.some((c) => c.source.slot === "realtime" && c.status === "ok"));
    const bad = scan(
      "voice({" +
        config +
        "realtime:openai({apiKey:'a'})," +
        pcm +
        "});voice({" +
        config +
        "stt:openai({apiKey:'a'})});voice({" +
        config +
        "});voice({stt:custom})",
      true,
    );
    for (const slot of ["realtime", "stt"])
      assert(
        bad.some((c) => c.source.slot === slot && c.status === "fail"),
        JSON.stringify(bad),
      );
    assert.equal(
      bad.filter((c) => c.id.endsWith("/host") && c.status === "fail").length,
      2,
    );
    const stores = scan(
      "memory();sqlite({path:':memory:'});file({});pg({});pg({sql:client})",
      true,
      ["--voice", "--production"],
    );
    for (const [api, status] of [
      ["createVoiceMemoryStore", "warn"],
      ["createVoiceSQLiteSessionStore", "warn"],
      ["createVoiceFileSessionStore", "fail"],
      ["createVoicePostgresSessionStore", "fail"],
      ["createVoicePostgresSessionStore", "skip"],
    ])
      assert(
        stores.some((c) => c.source.api === api && c.status === status),
        JSON.stringify(stores),
      );
    write(
      "capture.mjs",
      imports +
        "\nif(![" +
        names.join(",") +
        "].every(f=>typeof f==='function'))throw Error('factory');\n" +
        `
 import {inspectVoiceReadiness,createVoiceMemoryTraceEventStore,buildVoiceProductionReadinessReport} from '@absolutejs/voice';
 const store=createVoiceMemoryTraceEventStore();
 const report=await buildVoiceProductionReadinessReport({store,additionalChecks:[{label:"PRIVATE_MARKER",detail:"PRIVATE_MARKER",status:"fail"}]});
 console.log(JSON.stringify(inspectVoiceReadiness(report))); `,
    );
    const raw = run(root, ["run", "capture.mjs"]);
    assert(!raw.includes("PRIVATE_MARKER"));
    const data = JSON.parse(raw);
    assert(data.failures.includes("other"));
    write("report.json", raw);
    const evidence = check(
      "",
      ["--voice", "--evidence", "report.json"],
      1,
    ).find((c) => c.id.endsWith("/evidence/voice-readiness"));
    assert.match(evidence?.detail, /private Voice report/);
  },
);
console.log(
  "Voice host, routing, grant binding, interruption, readiness and 19 adapter factories passed",
);
