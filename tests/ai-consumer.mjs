import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--ai",
  {
    "@absolutejs/ai": process.env.AI_SPEC ?? "0.13.0",
    "@absolutejs/billing": "0.27.0",
    "@absolutejs/sync": "4.0.0",
    elysia: "2.0.0-rc.1",
  },
  ({ root, run, check }) => {
    const write = (name, code) => writeFileSync(join(root, name), code);
    const rules = JSON.parse(
      readFileSync(
        join(root, "node_modules/@absolutejs/ai/package.json"),
        "utf8",
      ),
    ).absolutejs.doctorWiring.self;
    assert.equal(rules.length, 44);
    const imports = rules.map(
      ({ name, path }, i) =>
        "import {" +
        name +
        " as f" +
        i +
        "} from " +
        JSON.stringify("@absolutejs/ai" + path.slice(1)) +
        ";",
    );
    const code =
      imports.join("\n") +
      "\n" +
      rules
        .map(
          (r, i) =>
            "f" +
            i +
            "({apiKey:'PRIVATE_MARKER',baseUrl:'https://example.invalid',clientId:'PRIVATE_MARKER',clientSecret:'PRIVATE_MARKER',tokenUrl:'https://example.invalid/auth'})",
        )
        .join(";\n");
    const all = check(code).filter((c) => c.source);
    assert.equal(all.length, rules.length, JSON.stringify(all.slice(0, 2)));
    assert(all.every((c) => c.status === "ok"));
    const prefix =
      "import {openai as provider,gemini,openaiCompatible,ollama} from '@absolutejs/ai';";
    function review(call, status, env = {}) {
      const result = check(
        prefix + call,
        ["--ai", "--production"],
        status === "fail" ? 1 : 0,
        env,
      ).find((c) => c.source);
      assert.equal(result?.status, status, call + JSON.stringify(result));
    }
    for (const call of [
      "provider()",
      "provider({})",
      "provider({apiKey:' '})",
      "provider({apiKey:'PRIVATE_MARKER',tokenSource:42})",
      "gemini({tokenSource:()=>''})",
      "openaiCompatible({apiKey:'PRIVATE_MARKER'})",
      "ollama({baseUrl:'file:///PRIVATE_MARKER'})",
      "provider({apiKey:'PRIVATE_MARKER',baseUrl:'https://user:pass@example.invalid'})",
    ])
      review(call, "fail");
    review("provider({tokenSource:async()=>'PRIVATE_MARKER'})", "ok");
    review("provider({tokenSource:makeToken()})", "skip");
    review("provider({apiKey:process.env.AI_TOKEN})", "warn");
    review("provider({apiKey:process.env.AI_TOKEN})", "skip", {
      AI_TOKEN: "PRIVATE_MARKER",
    });
    review("ollama()", "ok");
    review("ollama({baseUrl:'http://example.invalid'})", "warn");
    review("ollama({baseUrl:'http://localhost:11434'})", "ok");
    write(
      "probe.mjs",
      imports.join("\n") +
        "\nif(![" +
        rules.map((_, i) => "f" + i).join(",") +
        "].every(x=>typeof x==='function'))throw Error('missing factory');\n" +
        `
 import {createAIProviderRouter,inspectAIReadiness,observeAIStream,AIInputError} from "@absolutejs/ai";
 import {withZeroCostSpend} from "@absolutejs/billing/spend";
 await withZeroCostSpend({kind:"synthetic",maxMicros:0,allow:()=>true},async()=>{
 const local={inputCapacity:{countTokens:async()=>10,getLimits:async()=>({maxInputTokens:10,maxOutputTokens:5})},stream(){throw Error("unexpected")}};
 const provider=createAIProviderRouter({PRIVATE_MARKER:local,backup:local});
 const params={model:"PRIVATE_MARKER",messages:[]};
 const ready=await inspectAIReadiness(provider,params,{recovery:{models:["backup"]}});
 const missing=await inspectAIReadiness(provider,params,{recovery:{models:["unknown"]}});
 const reports=[];
 for(const models of [["backup"],["PRIVATE_MARKER","backup"]]){
 await Array.fromAsync(observeAIStream({models,async *stream(m){if(m!=="backup")throw new AIInputError("capacity_unavailable","PRIVATE_MARKER",429);yield {type:"done"}}},report=>{reports.push(report)}));
 }
 console.log(JSON.stringify([ready,missing,...reports]));
 });
 `,
    );
    const raw = run(root, ["run", "probe.mjs"]);
    assert(!raw.includes("PRIVATE_MARKER"));
    const [ready, missing, stream, fallback] = JSON.parse(raw);
    for (const [report, status] of [
      [ready, "ok"],
      [missing, "fail"],
      [stream, "ok"],
      [fallback, "warn"],
      [{ ...ready, observedAt: 0 }, "fail"],
      [{ ...ready, checked: 1 }, "fail"],
      [{ ...ready, package: "wrong" }, "fail"],
      [{ ...stream, attempts: 0 }, "fail"],
      [{ ...stream, outcome: "PRIVATE_MARKER" }, "fail"],
    ]) {
      write("report.json", JSON.stringify(report));
      const result = check(
        "",
        ["--ai", "--evidence", "report.json"],
        status === "fail" ? 1 : 0,
      ).find((c) => c.id.endsWith("/evidence/ai-readiness"));
      assert.equal(result?.status, status, JSON.stringify(result));
    }
  },
);
console.log("AI factory, preflight and stream checks passed");
