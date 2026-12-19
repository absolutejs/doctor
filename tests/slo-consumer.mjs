import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--slo",
  { "@absolutejs/slo": process.env.SLO_SPEC ?? "0.2.0" },
  ({ check, run, root }) => {
    const prefix = `import {evaluateSlo as measure, evaluateBurnRates, sloReleaseGate as gate,sloIncidentDecision} from "@absolutejs/slo";
 const def={id:"PRIVATE_MARKER",windowMs:100,objective:0.99,minimumSamples:10};
 const m={complete:true,good:100,total:100,start:0,end:100};`;
    const broken =
      prefix +
      `
 measure({...def,minimumSamples:0},m);
 measure({...def,windowMs:100},{...m,start:0,end:99});
 measure(def,{...m,complete:false});
 measure(def,{...m,good:101,total:100});
 gate(value);
 gate(value,{maxAgeMs:0,burn:false});
 gate(value,{maxAgeMs:100});
 gate(value,{maxAgeMs:100,burn:{severity:"none"}});
 evaluateBurnRates({maxAgeMs:100,burn:[{windows:[{name:"same",evaluation:a},{name:"same",evaluation:b}]}]});
 evaluateBurnRates({maxAgeMs:100,burn:[{windows:[],warningThreshold:10,criticalThreshold:5}]});
 sloIncidentDecision({evaluation:value,incidentOpen:"yes",maxAgeMs:5,burn:false});
 `;
    const rows = check(broken, ["--slo"], 1);
    assert.equal(
      rows.filter((c) => c.status === "fail").length,
      11,
      JSON.stringify(rows),
    );
    assert(rows.some((c) => c.detail.includes("maxAgeMs")));
    assert(
      !check(broken, ["--slo", "--metadata-only"]).some((c) =>
        c.detail.includes("maxAgeMs"),
      ),
    );
    const good = check(
      prefix +
        `
 const value=measure(def,m);
 gate(value,{maxAgeMs:50,burn:false});
 sloIncidentDecision({evaluation:value,incidentOpen:false,maxAgeMs:50,burn:false});
 evaluateBurnRates({maxAgeMs:100,burn:[{windows:[{name:"fast",evaluation:a},{name:"slow",evaluation:b}]}]});
 gate(value,policy);
 measure(opaque,{...other,end:99});
 measure(opaque,{...other,good:101});
 `,
    );
    assert.equal(
      good.filter((c) => c.detail.includes("Static SLO")).length,
      4,
      JSON.stringify(good),
    );
    assert.equal(
      good.filter(
        (c) => c.status === "skip" && c.detail.includes("Dynamic SLO"),
      ).length,
      3,
    );
    assert(
      !check("function evaluateSlo(){};evaluateSlo()").some(
        (c) => c.status === "fail",
      ),
    );
    run(root, [
      "-e",
      prefix +
        `
 const value=measure(def,m);
 if(gate(value,{maxAgeMs:100,burn:false,now:()=>100}).status!=="pass")throw Error();
 if(gate(value,{maxAgeMs:100,burn:false,now:()=>201}).status!=="fail")throw Error();
 `,
    ]);
    console.log("SLO provider and installed gate passed");
  },
);
