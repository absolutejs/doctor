import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--autoscaler",
  { "@absolutejs/autoscaler": process.env.AUTOSCALER_SPEC ?? "0.4.0" },
  ({ check, run, root }) => {
    const source =
      'import {createAutoscaler as scale,createMemoryFleetStore} from "@absolutejs/autoscaler";';
    const config =
      'fleetId:"PRIVATE_MARKER",maxSignalAgeMs:2000,store:createMemoryFleetStore(),signals:[{name:"cpu",read:()=>({score:1,observedAt:Date.now()})}],policy:{min:0,max:3,scaleUp:{threshold:1},scaleDown:{threshold:0}},actuator:{list:()=>[],spawn:()=>instance,drain:()=>{},terminate:()=>{}}';
    const scan = (body, exit = 0) =>
      check(
        source + "scale({" + body + "})",
        ["--autoscaler", "--production"],
        exit,
      );
    const good = scan(config);
    assert(
      good.some(
        (c) =>
          c.source?.api === "createMemoryFleetStore" && c.status === "warn",
      ),
    );
    assert(
      good.some(
        (c) => c.source?.api === "createAutoscaler" && c.status === "ok",
      ),
    );
    assert(
      scan(config.replace("2000", "0"), 1).some(
        (c) => c.source?.api === "createAutoscaler" && c.status === "fail",
      ),
    );
    run(root, [
      "-e",
      `
 import {Database} from "bun:sqlite";
 import {createAutoscaler} from "@absolutejs/autoscaler";
 import {createSqliteFleetStore} from "@absolutejs/autoscaler/sqlite";
 const db=new Database("fleet.db");
 const members=[];
 const build=()=>createAutoscaler({fleetId:"consumer",store:createSqliteFleetStore(db),maxSignalAgeMs:10000,signals:[],policy:{min:1,max:1,scaleUp:{threshold:1},scaleDown:{threshold:0}},actuator:{list:()=>members,spawn:()=>{members.push({state:"pending",id:"a"});return members[0]},drain(){},terminate(){}}});
 const plan=await build().evaluate();
 await build().applyDecision(JSON.parse(JSON.stringify(plan)));
 if(!((await build().state()).lastUp)||members.length!==1)throw Error();
 db.close();
 `,
    ]);
    console.log("Autoscaler installed CLI and SQLite checks passed");
  },
);
