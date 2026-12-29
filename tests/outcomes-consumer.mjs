import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--outcomes",
  {
    "@absolutejs/outcomes": process.env.OUTCOMES_SPEC ?? "0.5.3",
    "@absolutejs/health": "0.7.0",
    "drizzle-orm": "1.0.0-rc.6",
    "@electric-sql/pglite": "0.3.14",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "check.mjs"),
      `
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import {createMemoryOutcomeStore,defineOutcomeVocabulary,computeOutcomeStats,compareOutcomeSlices,renderEvidence} from "@absolutejs/outcomes";
import {createDrizzleOutcomeStore} from "@absolutejs/outcomes/drizzle";
import {createOutcomesHealthChecks,watchOutcomeStore} from "@absolutejs/outcomes/health";
const client=new PGlite();
try{
await client.exec("CREATE TABLE outcome_artifacts(id text PRIMARY KEY,owner_id text NOT NULL,kind text NOT NULL,features jsonb NOT NULL,variant text,experiment_id text,at timestamptz NOT NULL); CREATE TABLE outcome_events(id bigserial PRIMARY KEY,artifact_id text NOT NULL REFERENCES outcome_artifacts(id),outcome text NOT NULL,at timestamptz NOT NULL,UNIQUE(artifact_id,outcome));");
const vocabulary=defineOutcomeVocabulary({artifacts:{item:{label:"Item",features:{tag:{type:"string"}}}},outcomes:["read","read"]});
for(const store of [watchOutcomeStore(createMemoryOutcomeStore()),createDrizzleOutcomeStore({db:drizzle({client})})]){
const input={id:"a",ownerId:"owner",kind:"item",features:{tag:"constructor"},variant:"toString",at:new Date(1000)};
await store.recordArtifact(input);
input.at.setTime(0);
input.features.tag="changed";
await store.recordArtifact({...input,id:"b",ownerId:"other",at:new Date(2000)});
const event={artifactId:"a",ownerId:"owner",outcome:"read"};
await store.recordOutcome({...event,ownerId:"other"});
const rows=()=>store.listArtifactsWithOutcomes("owner","item",new Date(1));
const first=await rows();
assert.equal(first.length,1);
assert.deepEqual(first[0].outcomes,[]);
first[0].features.tag="edited";
await store.recordOutcome(event);
await store.recordOutcome(event);
const own=await rows();
assert.deepEqual(own[0].outcomes,["read"]);
assert.equal(own[0].features.tag,"constructor");
const quiet=computeOutcomeStats(vocabulary,"item",own,{minSample:2});
assert.match(renderEvidence(quiet),/Not enough/);
const all=await store.listAllArtifactsWithOutcomes("item",new Date(1));
const stats=computeOutcomeStats(vocabulary,"item",all,{minSample:2});
assert.equal(stats.overall.outcomes.read.rate,0.5);
assert.equal(stats.byVariant.toString.count,2);
assert.match(renderEvidence(stats),/tag=constructor/);
assert.equal(compareOutcomeSlices(stats,"read",{sliceFloor:1})[0].lift,0.5);
}
assert(createOutcomesHealthChecks().length);
}finally{await client.close()}
`,
    );
    run(root, ["check.mjs"]);
  },
);
console.log(
  "Outcomes memory and PGlite attribution, snapshots, deduplication, evidence and lift passed",
);
