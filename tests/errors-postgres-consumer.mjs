import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--errors-postgres",
  {
    "@absolutejs/errors-postgres": process.env.ERRORS_POSTGRES_SPEC ?? "0.6.4",
    "@absolutejs/errors": "0.14.2",
    "@absolutejs/health": "0.7.0",
    effect: "3.22.0",
    "drizzle-orm": "1.0.0-rc.6",
    "@electric-sql/pglite": "0.3.14",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "issues.mjs"),
      `
import assert from "node:assert/strict";
import {Effect} from "effect";
import {PGlite} from "@electric-sql/pglite";
import {drizzle} from "drizzle-orm/pglite";
import {createDrizzleIssueStore,createPostgresIssueStore,createIssueTriage} from "@absolutejs/errors-postgres";
const client=new PGlite();
try{
 const sql=(parts,...values)=>{
  const args=[];
  let text=parts[0];
  values.forEach((value,i)=>{
   text+=(value?.rawSql??("$"+args.push(value)))+parts[i+1];
  });
  return client.query(text,args).then(r=>r.rows);
 };
 sql.unsafe=rawSql=>({rawSql,then:(ok,fail)=>client.exec(rawSql).then(ok,fail)});
 assert.throws(()=>createPostgresIssueStore({sql,tablePrefix:"bad-name"}),/tablePrefix/);
 const db=drizzle({client});
 const exec=Effect.runPromise;
 const at=Date.now();
 for(const [project,store] of [["tag",createPostgresIssueStore({sql})],["orm",createDrizzleIssueStore({db})]]){
  const fingerprint="same";
  const event={project,fingerprint,at,name:"Error",message:"example",release:"r1",level:"warning",environment:"prod"};
  assert.equal((await exec(store.record(event))).isNew,true);
  await exec(store.setState(project,fingerprint,"resolved"));
  const earlier={...event,at:at-10,level:"error"};
  const update=await exec(store.recordCoalesced({representative:earlier,occurrences:3,samples:[earlier],firstSeen:at-20,lastSeen:at-10}));
  assert.equal(update.isRegression,true);
  assert.equal(update.issue.firstSeen,at-20);
  assert.equal(update.issue.lastSeen,at);
  assert.equal(update.issue.timesSeen,4);
  assert.equal(update.issue.level,"error");
  assert.equal((await exec(store.listIssues({project:""}))).length,0);
  assert.equal((await exec(store.listIssues({environment:""}))).length,0);
  assert.equal((await exec(store.listEvents(project,fingerprint))).length,2);
  await exec(store.assign(project,fingerprint,project));
  assert.equal((await exec(store.getIssue(project,fingerprint))).value.assignee,project);
 }
 const board=createIssueTriage({db,project:"orm",eventSamples:1});
 const page=await board.list({severity:"error"});
 assert.equal(page.total,1);
 assert.equal(page.issues[0].assignee,"orm");
 assert.equal((await board.get("same")).events.length,1);
 assert.equal((await board.occurrences("same",2)).length,2);
 assert.equal((await board.stateCounts())[0].count,1);
 await board.assign("same","reviewer");
 await board.setState("same","resolved",{release:"r2",by:"reviewer"});
 assert.equal((await board.releaseStats(["r2"])).get("r2").fixed,1);
 assert.equal((await createIssueTriage({db,project:"tag"}).get("same")).issue.state,"unresolved");
}finally{await client.close()}
`,
    );
    run(root, ["issues.mjs"]);
  },
);
console.log(
  "Postgres tagged SQL, Drizzle, scoped triage and issue time bounds passed",
);
