import assert from "node:assert/strict";
import { join } from "node:path";
import {
  voiceCases,
  extra,
  grant,
  speech,
  model,
  ticket,
} from "./voiceCases.ts";
import { withConsumer } from "./consumer.mjs";
const vendor = (api) =>
  api.startsWith("azure")
    ? "azure"
    : api.startsWith("googleSpeech")
      ? "google-speech"
      : api === "openaiWhisper"
        ? "openai-whisper"
        : api;
const spec = (name, version) =>
  process.env.VOICE_PROVIDER_PACKS
    ? "file:" + join(process.env.VOICE_PROVIDER_PACKS, name + ".tgz")
    : version;
const packages = {
  "@absolutejs/voice": spec("voice", "0.17.2"),
  "@absolutejs/ai": "0.16.0",
  "@absolutejs/health": "0.7.0",
  elysia: "2.0.0-rc.1",
};
for (const api of Object.keys(voiceCases)) {
  const name = "voice-" + vendor(api);
  packages["@absolutejs/" + name] = spec(
    name,
    name.startsWith("voice-openai") ? "0.3.9" : "0.2.9",
  );
}
withConsumer("--voice", packages, ({ check }) => {
  for (const [api, [key, good, bad]] of Object.entries(voiceCases)) {
    const name = "voice-" + vendor(api),
      pkg = "@absolutejs/" + name;
    const settings =
      api === "openaiWhisper"
        ? "gateway:{mode:'turn',transcribe:async()=>{}},authorize:async()=>{}"
        : "project:'fixture',accessToken:'PRIVATE_MARKER',apiKey:'PRIVATE_MARKER',subscriptionKey:'PRIVATE_MARKER',region:'eastus',voice:'v',userId:'PRIVATE_MARKER',speaker:'s',voiceId:'v',model:'flux'";
    const app =
      "import {" +
      api +
      " as make} from '" +
      pkg +
      "';\n" +
      [good, bad, "dynamic"]
        .map(
          (v) => "make({" + settings + "," + extra(api) + key + ":" + v + "});",
        )
        .join("\n") +
      "\nmake({});";
    const rows = check(app, ["--" + name], 1);
    const owned = rows.filter((r) => r.id.startsWith(pkg + "/provider/"));
    assert.deepEqual(
      owned.slice(0, 3).map((r) => r.status),
      ["ok", api === "elevenlabs" ? "warn" : "fail", "skip"],
      api + JSON.stringify(owned),
    );
    assert(
      rows.some((r) => r.source?.factory === api && r.status === "fail"),
      api + " missing shared credential checks",
    );
  }
  const sample =
    "import {managedVoiceProviders as grants,managedVoiceRouting as routes} from '@absolutejs/voice/spend';const p=grants(host);const r=routes(host);";
  const rows = check(
    sample +
      [
        "p.bind(" + grant + ",()=>adapter)",
        "p.bind(" + grant.replace("1000000", "1000001") + ",()=>adapter)",
        "r.render(" +
          ticket +
          "," +
          speech.replace("8000", "7999") +
          ",()=>tts,()=>{})",
        "r.transcribe(" +
          ticket +
          "," +
          speech.replace("actor:'u'", "actor:'x'") +
          ",audio,()=>stt)",
        "r.model(" + ticket + "," + model.replace("32768", "32769") + ")",
        "r.model(ticket,plan)",
      ].join(";\n"),
    ["--voice"],
    1,
  );
  const owned = rows.filter((c) =>
    c.id.startsWith("@absolutejs/voice/provider/"),
  );
  assert.deepEqual(
    owned.map((r) => r.status),
    ["ok", "fail", "fail", "fail", "fail", "skip"],
    JSON.stringify(owned),
  );
  assert(!rows.some((c) => c.source?.api?.includes(".bind")));
  console.log(
    "Voice and 17 installed providers passed 19 factory and four managed method checks",
  );
});
