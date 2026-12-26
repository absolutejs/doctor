import { test, expect } from "bun:test";
import { authApis, authMethods, inspectAuth } from "../src/auth.js";
import { visitCalls } from "../src/source.js";
import {
  cases,
  base,
  guide,
  host,
  mobile,
  provider,
  stores,
} from "./authCases.js";
import inventory from "../docs/census-exports.json";
const loc = { file: "app.ts", path: "app.ts", line: 1, id: "1", label: "test" };
function scan(
  api: string,
  options: string,
  from = "@absolutejs/auth",
  prod = false,
  pin?: string,
): string | undefined {
  const pkg = from.split("/").slice(0, 2).join("/");
  const [factory, method] = api.split(".");
  const version =
    pin ?? inventory.find((r) => r.pkg === pkg.slice(12))!.version;
  const code =
    `import {${factory} as setup} from "${from}";` +
    (method ? `const c=setup(config);c.${method}` : "setup") +
    `(${options})`;
  let result: string | undefined;
  visitCalls(
    "app.ts",
    code,
    (c) => {
      if (c.method !== method) return;
      const r = inspectAuth(c, loc, pkg, prod, version);
      expect(JSON.stringify(r) ?? "").not.toContain("PRIVATE_MARKER");
      result = r?.status;
    },
    { methods: new Set(authMethods(pkg).map((n) => n.split(".")[1]!)) },
  );
  return result;
}
for (const pkg of [
  "@absolutejs/auth",
  "@absolutejs/auth-twilio",
  "@absolutejs/auth-expo",
]) {
  const inventoryRow = inventory.find((r) => r.pkg === pkg.slice(12))!;
  for (const [from, names] of authApis(pkg)) {
    for (const name of names) {
      test(from + " " + name + " verified export and inputs", () => {
        expect(
          (inventoryRow.apis as Record<string, string[]>)[
            "." + from.slice(pkg.length)
          ],
        ).toContain(name);
        if (name === "createInMemoryAuthSessionStore") {
          expect(scan(name, "", from, true)).toBe("warn");
          expect(scan(name, "", from)).toBe("ok");
        }
        for (const api of [
          name,
          ...authMethods(pkg).filter((m) => m.startsWith(name + ".")),
        ]) {
          if (
            !api.includes(".") &&
            (pkg.endsWith("-expo") || api === "createInMemoryAuthSessionStore")
          )
            continue;
          const [good, bad] = cases[api]!;
          expect(scan(api, good, from)).toBe("ok");
          expect(scan(api, bad, from)).toBe("fail");
          expect(
            scan(
              api,
              api.endsWith("AuthSessionStore") ? "dynamic,decode" : "dynamic",
              from,
            ),
          ).toBe("skip");
          expect(scan(api, bad, from, false, "0.0.1")).toBeUndefined();
        }
      });
    }
  }
}
test("host enforces route ownership, issuer equality, scope and revocation", () => {
  const push = "{tenant:'server',route(){},registrar:{}}";
  const app = (config: string) =>
    scan(
      "auth",
      "{" +
        base +
        "," +
        config.replace("oidc:{", "oidc:{" + stores + ",") +
        "}",
    );
  for (const bad of [
    "push:" + push,
    "oidc:{issuer:'https://a.test'},nativePush:" + push + ",push:" + push,
    "oidc:{issuer:'https://a.test'},apikeys:{apiClientStore:{},accessTokenStore:{},tokenRoute:'/oauth2/token/'}",
    "oidc:{issuer:'https://a.test',refreshTokenTtlMs:0}",
    "oidc:{issuer:'https://a.test',accessTokenTtlMs:-1}",
    "authSessionStore:{}",
    "sessionDurationMs:0",
    "unregisteredSessionDurationMs:-1",
  ])
    expect(app(bad)).toBe("fail");
  for (const bad of [
    host.replace(
      "issuer:'https://auth.example'",
      "issuer:'https://other.test'",
    ),
    host.replace("rotateToken(){}", "rotateToken:false"),
    host.replace("consumeCode(){}", "consumeCode:0"),
    host.replace("sign(){}", "sign:null"),
    host.replace("publicJwk:{}", "publicJwk:{d:'PRIVATE_MARKER'}"),
    host.replace("postClaimScopes:['read']", "postClaimScopes:['other']"),
    host.replace("allowAnonymous:true", "tokenTtlMs:0"),
    host.replace("guideRoute:'/register'", "guideRoute:'/auth.md'"),
  ])
    expect(scan("auth", bad)).toBe("fail");
  expect(
    app(
      "oidc:{issuer:'https://a.test',accessTokenTtlMs:()=>1000},push:" + push,
    ),
  ).toBe("skip");
  expect(app("oidc:{issuer:'https://a.test'},push:" + push)).toBe("ok");
  expect(
    scan("auth", "{" + base + ",cookieSecure:false}", undefined, true),
  ).toBe("fail");
  expect(app("cookieSecure:false")).toBe("ok");
  expect(scan("auth", host, undefined, true)).toBe("warn");
  expect(
    scan("auth", host.replace("scopes:['read']", "scopes:[dynamic]")),
  ).toBe("skip");
});
test("guide normalizes duplicate resource URLs and rejects empty scopes", () => {
  const row = guide.slice(guide.indexOf("[") + 1, -2);
  expect(
    scan(
      "generateAgentOAuthGuide",
      guide.replace(
        row,
        row + "," + row.replace("api.example'", "api.example/'"),
      ),
    ),
  ).toBe("fail");
  expect(scan("generateAgentOAuthGuide", guide.replace("['read']", "[]"))).toBe(
    "fail",
  );
});
test("mobile origin scope, redirects, disabled callbacks and protected parameters", () => {
  const from = "@absolutejs/auth/client/mobile";
  for (const [fields, status] of [
    ["allowedOrigins:['https://api.example/path']", "warn"],
    ["allowedOrigins:['http://api.example']", "fail"],
    ["scopes:['']", "fail"],
    ["clockSkewMs:-1", "fail"],
    ["allowedOrigins:runtime", "skip"],
  ])
    expect(
      scan(
        "createMobileAuthClient",
        mobile.replace("{", "{" + fields + ","),
        from,
      ),
    ).toBe(status);
  for (const k of [
    "client_id",
    "response_type",
    "redirect_uri",
    "code_challenge",
    "code_challenge_method",
    "nonce",
    "state",
  ])
    expect(
      scan(
        "createMobileAuthClient.signIn",
        "{authorizationParameters:{" + k + ":value}}",
        from,
      ),
    ).toBe("fail");
});
test("Twilio service, template and expiry boundaries", () => {
  const run = (arg: string) =>
    scan("createTwilioVerificationProvider", arg, "@absolutejs/auth-twilio");
  for (const n of [119999, 120000, 120000.5, 86400000, 86400001])
    expect(run(provider.replace("120000", String(n)))).toBe(
      n === 120000 || n === 86400000 ? "ok" : "fail",
    );
  expect(run(provider.replace("VA", "VE"))).toBe("fail");
  for (const prefix of ["HJ", "VA"])
    expect(
      run(
        provider.replace(
          "{",
          "{templates:{step_up:{sms:'" + prefix + "f".repeat(32) + "'}},",
        ),
      ),
    ).toBe(prefix === "HJ" ? "ok" : "fail");
});
