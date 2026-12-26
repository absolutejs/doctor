import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectTooling } from "../src/tooling.js";

function scan(name: string, api: string, input: string, production = true) {
  const from = "@absolutejs/" + name;
  const results: ReturnType<typeof inspectTooling>[] = [];
  visitCalls(
    "app.ts",
    `import {${api} as use} from "${from}";use(${input})`,
    (call) => {
      const finding = inspectTooling(
        call,
        { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "app" },
        from.split("/").slice(0, 2).join("/"),
        production,
      );
      if (finding) results.push(finding);
    },
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]!;
}
test("CLI permits secrets-only projects and checks deployment selection and target factories", () => {
  const check = (input: string) => scan("cli", "defineConfig", input).status;
  const stage =
    "{name:'PRIVATE_MARKER',remotePath:'/env',target:async()=>host}";
  expect(check("{}")).toBe("ok");
  expect(check("{deployments:[" + stage + "]}")).toBe("ok");
  expect(check("{deployments:[" + stage + "," + stage + "]}")).toBe("fail");
  for (const item of [
    "null",
    "{target:{},name:'x',remotePath:'x'}",
    "{target(){},name:'x',remotePath:' '}",
  ])
    expect(check("{deployments:[" + item + "]}")).toBe("fail");
  expect(check("{deployments:config}")).toBe("skip");
});
test("demo voiceover options on both public entry points", () => {
  for (const from of ["demo", "demo/voiceover"]) {
    expect(
      scan(
        from,
        "createElevenLabsVoiceover",
        "{outputDir:'out',apiKey:'PRIVATE_MARKER'}",
      ).status,
    ).toBe("ok");
    expect(
      scan(from, "createElevenLabsVoiceover", "{outputDir:'out',apiKey:' '}")
        .status,
    ).toBe("fail");
    expect(
      scan(
        from,
        "createDeepgramAuraVoiceover",
        "{outputDir:'out',apiKey:key,sampleRateHz:44100}",
      ).status,
    ).toBe("fail");
    expect(
      scan(from, "createVoiceTTSVoiceover", "{outputDir:'out',tts:{open(){}}}")
        .status,
    ).toBe("ok");
    expect(
      scan(from, "createVoiceTTSVoiceover", "{outputDir:'out',tts:{}}").status,
    ).toBe("fail");
    expect(scan(from, "createVoiceTTSVoiceover", "options").status).toBe(
      "skip",
    );
  }
});
test("Voice Tester distinguishes prebuilt transports from Twilio URLs and checks scenario bounds", () => {
  const body =
    "tts:{apiKey:'PRIVATE_MARKER'},stt:{apiKey:'key'},scenario:{id:'test',decide(){},maxDurationMs:1000}";
  const args = "{wsUrl:'wss://example.org/stream'," + body + "}";
  const run = (input: string) =>
    scan("voice-tester", "runTwilioScenario", input).status;
  expect(run(args)).toBe("ok");
  expect(scan("voice-tester", "runScenario", args).detail).toContain(
    "transport",
  );
  expect(
    scan("voice-tester", "runScenario", "{transport:client," + body + "}")
      .status,
  ).toBe("skip");
  expect(
    scan("voice-tester", "runScenario", "{transport:{}," + body + "}").status,
  ).toBe("fail");
  for (const input of [
    args.replace("1000", "0"),
    args.replace("decide(){}", "decide:null"),
    args.replace("PRIVATE_MARKER", " "),
    args.replace("stt:", "other:"),
  ])
    expect(run(input)).toBe("fail");
  const socket = (url: string, prod = true) =>
    scan("voice-tester", "twilioWsTransport", "{wsUrl:'" + url + "'}", prod)
      .status;
  expect(socket("ws://localhost", false)).toBe("ok");
  for (const url of [
    "ws://localhost",
    "wss://PRIVATE_MARKER@host",
    "wss://host/#foo",
    "invalid",
  ])
    expect(socket(url)).toBe("fail");
});
