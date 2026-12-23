import { expect, test } from "bun:test";
import { inspectEmail } from "../src/email.js";
import { visitCalls } from "../src/source.js";
function scan(api: string, args: string, suffix = "") {
  const checks: ReturnType<typeof inspectEmail>[] = [];
  visitCalls(
    "index.ts",
    "import {" +
      api +
      ' as use} from "@absolutejs/email' +
      suffix +
      '";use(' +
      args +
      ")",
    (call) => {
      const c = inspectEmail(
        call,
        { file: "index.ts", path: "index.ts", id: "1", line: 1, label: "test" },
        "@absolutejs/email",
        true,
        "0.15.0",
      );
      if (c) checks.push(c);
    },
  );
  expect(checks).toHaveLength(1);
  expect(JSON.stringify(checks)).not.toContain("PRIVATE_MARKER");
  return checks[0]!.status;
}
test("email leases, durable writes and authenticated event bindings", () => {
  const access =
    "{provider:'gmail',tenant:'t',mailbox:'m',lease(){},authorize(){}}";
  expect(scan("createGmailClient", access)).toBe("ok");
  expect(scan("createGmailClient", "{accessToken:'PRIVATE_MARKER'}")).toBe(
    "fail",
  );
  expect(
    scan("createGmailMailboxReader", "{access:" + access + "}", "/mailbox"),
  ).toBe("ok");
  const send =
    "msg,{access:" + access + ",approve(){},ledger:{durable:true,execute(){}}}";
  expect(scan("sendGmailMessage", send)).toBe("ok");
  expect(scan("sendGmailMessage", send.replace("true", "false"))).toBe("fail");
  expect(scan("sendGmailMessage", send.replace("approve(){},", ""))).toBe(
    "fail",
  );
  const hook =
    "request,{owner:" +
    access +
    ",binding:{provider:'gmail',subscription:'s',accountEmail:'email',serviceAccount:'svc',keys(){},audience:'aud'},authorize(){},handle(){},ledger:{durable:true,execute(){}}}";
  expect(scan("ingestEmailWebhook", hook)).toBe("ok");
  expect(scan("ingestEmailWebhook", hook.replace("keys(){},", ""))).toBe(
    "fail",
  );
  expect(scan("createInMemoryEmailSyncStateStore", "{synthetic:true}")).toBe(
    "fail",
  );
  expect(
    scan(
      "createPostgresEmailPageStore",
      "{runner:{transaction(){}},codec:{seal(){},open(){}},accept(){},authorize(){}}",
    ),
  ).toBe("ok");
});
