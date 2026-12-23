import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectCheckpoint } from "../src/checkpoints.js";
function check(api: string, args: string, pkg = "@absolutejs/sync/engine") {
  const results: ReturnType<typeof inspectCheckpoint>[] = [];
  visitCalls(
    "index.ts",
    "import {" + api + ' as make} from "' + pkg + '";make(' + args + ")",
    (call) =>
      results.push(
        inspectCheckpoint(
          call,
          {
            file: "index.ts",
            path: "index.ts",
            id: "1",
            line: 1,
            label: "test",
          },
          pkg.split("/").slice(0, 2).join("/"),
          true,
          pkg.endsWith("rag") ? "0.40.0" : "4.5.0",
        ),
      ),
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]?.status;
}
test("production polling rejects legacy and unsafe acknowledgement", () => {
  for (const from of ["engine", "mysql", "sqlite"]) {
    const checkPoll = (config: string) =>
      check("createPollingChangeSource", config, "@absolutejs/sync/" + from);
    expect(checkPoll("{startSeq:10,poll(){}}")).toBe("fail");
    expect(checkPoll("{checkpoint:cp,poll(){}}")).toBe("skip");
    expect(checkPoll("{checkpoint:cp,poll(){},receiver:{accept(){}}}")).toBe(
      "fail",
    );
  }
});
test("scope, review, protected storage and live manager", () => {
  const config =
    "{scope:{tenant:'PRIVATE_MARKER',source:'s',target:'i',account:'a',configuration:'1'},store:{durable:true,read(){},commit(){}},authorize(){},verifyReview(){},validate(){}}";
  expect(check("createSyncCheckpoint", config)).toBe("ok");
  expect(check("createSyncCheckpoint", config.replace("true", "false"))).toBe(
    "fail",
  );
  expect(check("createSyntheticCheckpointStore", "{synthetic:true}")).toBe(
    "fail",
  );
  expect(
    check("createPostgresCheckpointStore", "{query(){},codec:{seal(){}}}"),
  ).toBe("fail");
  for (const input of [
    "{synthetic:true}",
    "{sources:[],collection:c,saveState(){}}",
    "{sources:[],collection:c,tenant:'t',checkpoint(){},retryAttempts:11}",
  ])
    expect(check("createRAGSyncManager", input, "@absolutejs/rag")).toBe(
      "fail",
    );
  expect(
    check(
      "createRAGSyncManager",
      "{sources:[],collection:c,tenant:'t',checkpoint(){}}",
      "@absolutejs/rag",
    ),
  ).toBe("ok");
});
