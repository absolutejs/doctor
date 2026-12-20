import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--compliance",
  { "@absolutejs/compliance": process.env.COMPLIANCE_SPEC ?? "0.13.0" },
  ({ check, root, run }) => {
    const prefix = `import {runRetention as sweep,runErasure,collectEvidence,createCompliancePolicy,createMessagingConsentLedger,createPostgresMessagingConsentStore,createMessagingConsentDispatchPolicy,auditEvidenceSource,createMemoryMessagingConsentStore} from "@absolutejs/compliance";
import {assessSoc2,reviewSoc2Evidence} from "@absolutejs/compliance/soc2";`;
    const bad =
      prefix +
      `
createCompliancePolicy({classifications:{pii:{id:"wrong",retentionMs:-1}}})
sweep({policy,scanners:[],deleters:{},batchSize:0})
runErasure({policy,subject:{subjectId:""},erasers:[],dryRun:"PRIVATE_MARKER"})
collectEvidence({policy,period:{start:2,end:1},sources:[]})
const ledger=createMessagingConsentLedger({store:{}});ledger.revoke({recipient:"",transport:"invalid"},{source:"",at:-1});const db=createPostgresMessagingConsentStore(client);db.purge({before:-1})
createPostgresMessagingConsentStore({query:1})
createMessagingConsentDispatchPolicy({ledger:{decision:false}})
auditEvidenceSource({append(){}})
assessSoc2({system:"s",environment:"prod",days:0,asOf:1,categories:[],checks:[],observations:[],submissions:[]})
reviewSoc2Evidence({assessment,trust:{head:null},snapshot,recordId:"sample",now:5,maxAgeMs:0})
`;
    const rows = check(bad, ["--compliance"], 1);
    assert.equal(
      rows.filter((r) => r.status === "fail").length,
      12,
      JSON.stringify(rows),
    );
    assert(
      !check(bad, ["--compliance", "--metadata-only"]).some((r) =>
        r.detail.includes("batchSize"),
      ),
    );
    const good = check(
      prefix +
        `
createCompliancePolicy({classifications:{pii:{id:"pii",retentionMs:10}}})
createMessagingConsentLedger({store:createMemoryMessagingConsentStore()})
sweep({policy,scanners:[],deleters:{}})
runErasure(options)
assessSoc2({system:"s",environment:"prod",days:1,asOf:1,categories:["Security"],checks:[],observations:[],submissions:[]})
`,
    );
    for (const message of [
      "Static Compliance",
      "Preview only",
      "Dynamic Compliance",
      "Memory consent",
    ])
      assert(
        good.some((r) => r.detail.includes(message)),
        JSON.stringify(good),
      );
    check("function runRetention(){};runRetention({batchSize:0})");
    run(root, [
      "--no-env-file",
      "-e",
      `import {createMessagingConsentLedger,createMemoryMessagingConsentStore} from "@absolutejs/compliance";
import {reviewSoc2Evidence} from "@absolutejs/compliance/soc2";
const ledger=createMessagingConsentLedger({store:createMemoryMessagingConsentStore()})
const s={programId:"alerts",purpose:"example",transport:"sms",recipient:"demo"}
await ledger.revoke(s,{at:20,source:"fixture"})
await ledger.grant(s,{at:10,source:"fixture"})
if((await ledger.decision(s)).allowed||typeof reviewSoc2Evidence!=="function")throw Error("installed contract")
`,
    ]);
  },
);
