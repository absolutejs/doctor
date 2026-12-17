import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";

const flag = "--agent-conformance";
withConsumer(
  flag,
  {
    "@absolutejs/agency": "0.8.0",
    "@absolutejs/execution": "0.16.0",
    "@absolutejs/agent-conformance": "0.16.0",
    "@absolutejs/agent-trust": "0.2.4",
    "@absolutejs/agent-discovery": "0.2.6",
    "@absolutejs/agent": "0.41.0",
    "@absolutejs/agent-runtime": "0.3.0",
    "@absolutejs/auth": "0.113.3",
    "drizzle-orm": "1.0.0-rc.6",
  },
  ({ root, run, check }) => {
    const code = `
import {createAgency,allowAllPolicy,createMemoryAgencyStore} from "@absolutejs/agency";
import {createEffectAdapterRegistry} from "@absolutejs/execution";
import {createAgentRegistry} from "@absolutejs/agent-discovery";
import {enforceAgentTrustPolicy,deriveAgentValue} from "@absolutejs/agent-trust";
import {runTrustConformance} from "@absolutejs/agent-conformance";
import {createEffectWorker} from "@absolutejs/agent/execution";
createAgency({policy:allowAllPolicy(),store:createMemoryAgencyStore()});
createEffectAdapterRegistry({store:db,verifyEvidence:async()=>true});
createAgentRegistry({store:db});
enforceAgentTrustPolicy(value,{sink:"output",allowedPurposes:["data"],requireVerifiedProof:true});
deriveAgentValue(value,parents,{purpose:"data",transformation:{id:"id",at:"now"},provenance:{source:"PRIVATE_MARKER",sourceType:"user",retrievedAt:"now"}});
runTrustConformance(null);
createEffectWorker({workerId:"",store:db,handlers:{}});
`;
    const flags = [
      "--agency",
      "--execution",
      "--agent-discovery",
      "--agent-trust",
      flag,
      "--agent",
      "--production",
    ];
    const rows = check(code, flags, 1).filter((c) => c.source);
    for (const label of [
      "createAgency",
      "createEffectAdapterRegistry",
      "createAgentRegistry",
      "enforceAgentTrustPolicy",
      "runTrustConformance",
      "createEffectWorker",
      "deriveAgentValue",
    ]) {
      const row = rows.find((c) => c.label === label);
      assert.equal(
        row?.status,
        label === "deriveAgentValue" ? "ok" : "fail",
        label + " " + row?.detail,
      );
    }
    assert.equal(
      check(code, ["--execution", "--production"], 1).filter((c) => c.source)
        .length,
      1,
    );
    assert(
      !check(code, [
        ...flags.filter((f) => f !== "--production"),
        "--metadata-only",
      ]).some((c) => c.source),
    );
    const reports = JSON.parse(
      run(root, [
        "-e",
        `
import {inspectAgentConformance as inspect,runTrustConformance,executionAdapterSuites,conformanceSuites} from "@absolutejs/agent/conformance";
const trust=await runTrustConformance(()=>({externalInstructionDenied:async()=>true,taintSurvivesDerivation:async()=>true,secretDeniedAtActionSink:async()=>{throw Error("PRIVATE_MARKER")}}));
const rows=executionAdapterSuites.map(suite=>({suite,passed:conformanceSuites[suite].length,failed:0,results:conformanceSuites[suite].map(name=>({name,passed:true}))}));
console.log(JSON.stringify([inspect([trust]),inspect(rows,"execution-adapter"),inspect(rows.slice(1),"execution-adapter")]));
`,
      ]),
    );
    assert(!JSON.stringify(reports).includes("PRIVATE_MARKER"));
    function evidence(data, exit = 1) {
      writeFileSync(join(root, "report.json"), JSON.stringify(data));
      const row = check("", [flag, "--evidence", "report.json"], exit).find(
        (c) => c.id.includes("/evidence/"),
      );
      assert.equal(row?.status, exit ? "fail" : "ok");
      return row.detail;
    }
    assert(evidence(reports[0]).includes("trust/secret-action-sink"));
    assert(evidence(reports[1], 0).includes("execution-adapter"));
    assert(evidence(reports[2]).includes("agent-durable-execution-boundary"));
    assert(evidence({ ...reports[1], observedAt: 0 }).includes("expired"));
    assert(
      evidence({ ...reports[1], proof: "PRIVATE_MARKER" }).includes(
        "valid local report",
      ),
    );
    console.log(
      "Verified agent control packages, reexports, focused checks, metadata-only and redacted evidence",
    );
  },
);
