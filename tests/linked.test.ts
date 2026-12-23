import { expect, test } from "bun:test";
import { visitCalls } from "../src/source.js";
import { inspectLinked } from "../src/linked.js";
function check(api: string, args: string, pkg = "@absolutejs/auth") {
  const results: ReturnType<typeof inspectLinked>[] = [];
  visitCalls(
    "index.ts",
    "import {" + api + ' as make} from "' + pkg + '";make(' + args + ")",
    (call) =>
      results.push(
        inspectLinked(
          call,
          {
            file: "index.ts",
            path: "index.ts",
            id: "1",
            line: 1,
            label: "test",
          },
          pkg,
          true,
          "0.118.0",
        ),
      ),
  );
  expect(results).toHaveLength(1);
  expect(JSON.stringify(results)).not.toContain("PRIVATE_MARKER");
  return results[0]?.status;
}
test("require durable live resolution, exact scope and protected state", () => {
  const api = "createScopedLinkedResolver";
  const input =
    "{scope:{tenant:'PRIVATE_MARKER',ownerRef:'o',externalAccountId:'e',bindingId:'b',connectorProvider:'p',purpose:'agent_action',grantId:'g',requiredScopes:[]},store:{durable:true,read(){},commit(){}},authorize(){},maxLeaseMs:10}";
  expect(check(api, input, "@absolutejs/linked-providers")).toBe("ok");
  for (const invalid of [
    input.replace("true", "false"),
    input.replace("authorize(){},", ""),
    input.replace("10", "0"),
    input.replace("tenant:'PRIVATE_MARKER',", ""),
  ])
    expect(check(api, invalid)).toBe("fail");
  expect(
    check("createLinkedProviderCredentialResolver", "{synthetic:true}"),
  ).toBe("fail");
  expect(
    check("createNeonLinkedAccountStore", "{databaseUrl:'PRIVATE_MARKER'}"),
  ).toBe("fail");
  expect(
    check(
      "createSlackChatAdapter",
      "{resolver:{mode:'synthetic'}}",
      "@absolutejs/chat-slack",
    ),
  ).toBe("fail");
});
