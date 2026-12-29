import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";

withConsumer(
  "--package",
  { "@absolutejs/cli": process.env.CLI_SPEC ?? "0.3.0-beta.6" },
  ({ run, root }) => {
    const cli = "node_modules/@absolutejs/cli/bin/absolutejs.js";
    const config = (extra, broker = true) =>
      writeFileSync(
        join(root, "absolutejs.config.ts"),
        `
 import {defineConfig} from "@absolutejs/cli";
 export default defineConfig({
 secrets:${broker ? ' {resolve:async()=>({value:"PRIVATE_MARKER",fingerprint:"stub"}),rotate:async()=>{throw Error()},fingerprint:()=>"stub"}' : "undefined"},
 deployments:[{name:"local",remotePath:"/mock/.env",target:async()=>({description:"test",exec:async()=>({exitCode:0,stdout:"API_KEY=before",stderr:""})}),secretNames:["API_KEY"],extras:${JSON.stringify(extra)}}]
 });
 `,
      );
    const diff = (stage, exit = 0) => {
      const output = run(root, [cli, "env", "diff", stage, "--json"], exit);
      assert(!output.includes("PRIVATE_MARKER"));
      return JSON.parse(output);
    };
    config({ REGION: "west" });
    assert.deepEqual(
      diff("local").diff.map((r) => [r.key, r.status]),
      [
        ["API_KEY", "changed"],
        ["REGION", "added"],
      ],
    );
    assert.match(diff("missing", 1).error, /unknown deployment/);
    config({ API_KEY: "duplicate" });
    assert.match(diff("local", 1).error, /BOTH/);
    config({ invalid: "x" });
    assert.match(diff("local", 1).error, /invalid env key/);
    config({}, false);
    assert.match(diff("local", 1).error, /secrets is not set/);
    assert.match(
      JSON.parse(run(root, [cli, "deploy", "releases", "local", "--json"], 1))
        .error,
      /no deployer/,
    );
  },
);
console.log(
  "CLI installed command, environment diff and deployment checks passed",
);
