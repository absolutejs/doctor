import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";

withConsumer(
  "--cli",
  {
    "@absolutejs/bvm": "0.1.7",
    "@absolutejs/changelog": "0.10.6",
    "@absolutejs/manifest": "0.10.2",
    "@absolutejs/cli": "0.3.0-beta.4",
    "@absolutejs/demo": "0.0.1-beta.3",
    "@absolutejs/voice-tester": "0.0.4-beta.8",
    "@absolutejs/ai": "0.15.3",
    "bun-types": "1.4.2",
    typebox: "1.4.9",
  },
  ({ check, root }) => {
    for (const name of ["bvm", "doctor"]) {
      assert(
        check("", ["--" + name]).some(
          (c) =>
            c.id === "@absolutejs/" + name + "/manifest" && c.status === "ok",
        ),
      );
    }
    for (const [name, api, good, bad] of [
      [
        "cli",
        "defineConfig",
        "{deployments:[{name:'prod',remotePath:'/env',target:async()=>host}]}",
        "{deployments:[{name:'PRIVATE_MARKER',target:false}]}",
      ],
      [
        "demo/voiceover",
        "createDeepgramAuraVoiceover",
        "{apiKey:'PRIVATE_MARKER',outputDir:'out',sampleRateHz:24000}",
        "{apiKey:'PRIVATE_MARKER',outputDir:'out',sampleRateHz:3}",
      ],
      [
        "voice-tester",
        "runTwilioScenario",
        "{wsUrl:'wss://example.org/stream',tts:{apiKey:'PRIVATE_MARKER'},stt:{apiKey:'key'},scenario:{id:'test',maxDurationMs:1000,decide(){}}}",
        "{wsUrl:'ws://PRIVATE_MARKER.example'}",
      ],
    ]) {
      const code =
        "import {" + api + " as use} from '@absolutejs/" + name + "';use(";
      const flags = ["--" + name.split("/")[0], "--production"];
      const match = (c) => c.id.includes("/tooling/" + api + "/");
      for (const [args, status] of [
        [good, "ok"],
        [bad, "fail"],
        ["settings", "skip"],
      ]) {
        const rows = check(code + args + ")", flags, status === "fail" ? 1 : 0);
        assert.equal(rows.find(match)?.status, status, JSON.stringify(rows));
      }
      assert(
        !check(code + bad + ")", [flags[0], "--metadata-only"]).some(match),
      );
      assert(!check(code + bad + ")", ["--bvm"]).some(match));
    }
    const write = (path, value) =>
      writeFileSync(join(root, path), JSON.stringify(value));
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const name = "@absolutejs/fixture";
    write("package.json", {
      ...pkg,
      name,
      version: "1.0.0",
      absolutejs: { manifestContract: 2 },
      exports: {
        "./manifest": "./manifest.mjs",
        "./manifest.json": "./manifest.json",
      },
    });
    writeFileSync(join(root, "manifest.mjs"), 'throw Error("NEVER_EXECUTE")');
    const manifest = JSON.parse(
      readFileSync(
        join(root, "node_modules/@absolutejs/doctor/manifest.json"),
        "utf8",
      ),
    );
    for (const [identity, status] of [
      ["@absolutejs/other", "warn"],
      [name, "ok"],
    ]) {
      manifest.identity.name = identity;
      write("manifest.json", manifest);
      write("changelog.json", { contract: 1, name: identity, releases: [] });
      for (const [key, id] of [
        ["manifest", "manifest"],
        ["changelog", "history"],
      ]) {
        const match = (c) => c.id === "@absolutejs/" + key + "/provider/" + id;
        const rows = check("", ["--" + key]);
        assert.equal(rows.find(match)?.status, status, JSON.stringify(rows));
        assert(!check("", ["--" + key, "--metadata-only"]).some(match));
      }
    }
    console.log("Tooling and Voice Tester packed checks passed");
  },
);
