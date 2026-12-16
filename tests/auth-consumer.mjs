// Run on demand after building Doctor. Only named fixtures and packages are
// installed. Never execute the application or contact an identity provider.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = mkdtempSync(join(tmpdir(), "doctor-auth-"));
const local = join(root, "doctor.tgz");
function run(cwd, args, exit = 0, env = process.env) {
  const result = Bun.spawnSync([process.execPath, ...args], { cwd, env });
  assert.equal(result.exitCode, exit, result.stderr.toString().slice(-500));
  return result.stdout.toString();
}
try {
  if (!process.env.DOCTOR_SPEC)
    run(process.cwd(), [
      "pm",
      "pack",
      "--ignore-scripts",
      "--quiet",
      "--filename",
      local,
    ]);
  const dependencies = {
    "@absolutejs/doctor": process.env.DOCTOR_SPEC ?? "file:" + local,
    "@absolutejs/auth": process.env.AUTH_SPEC ?? "0.113.3",
    "@absolutejs/auth-twilio": process.env.TWILIO_SPEC ?? "0.4.2",
    twilio: "6.0.2",
    elysia: "2.0.0-rc.1",
    ...(process.env.ABSOLUTE_SPEC
      ? { "@absolutejs/absolute": process.env.ABSOLUTE_SPEC }
      : {}),
  };
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ private: true, dependencies }),
  );
  run(root, ["install", "--ignore-scripts", "--omit=optional"]);
  if (process.env.ABSOLUTE_SPEC)
    writeFileSync(join(root, "absolute.config.ts"), "export default {}");
  const host =
    "import {auth as setup} from '@absolutejs/auth/server';import * as a from '@absolutejs/auth';import {createTwilioVerificationProvider as sms} from '@absolutejs/auth-twilio';";
  function check(code, flags = ["--auth"], exit = 0, extra = {}) {
    writeFileSync(
      join(root, "index.ts"),
      host + code + ";throw Error('NEVER_EXECUTE')",
    );
    const cli = process.env.ABSOLUTE_SPEC
      ? ["node_modules/@absolutejs/absolute/dist/cli/index.js", "doctor"]
      : ["node_modules/@absolutejs/doctor/dist/cli.js"];
    const output = run(root, [...cli, ...flags, "--json"], exit, {
      PATH: process.env.PATH,
      HOME: root,
      TELEMETRY_OFF: "1",
      ...extra,
    });
    assert(!output.includes("PRIVATE_MARKER"));
    return JSON.parse(output).checks;
  }
  const configured =
    "const options={google:{}};setup({authSessionStore:a.createRedisAuthSessionStore(client,decode),verificationProvider:sms(opts),providersConfiguration:a.providersFromEnv(options),maxSessions:0,cookieSecure:'PRIVATE_MARKER'})";
  const status = (checks, suffix) =>
    checks.find((c) => c.id?.endsWith("/" + suffix))?.status;
  const missing = check(configured);
  const sms = check(configured, ["--auth-twilio"]);
  for (const key of [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_VERIFY_SERVICE_SID",
  ])
    assert.equal(status(sms, "env/" + key), "warn");
  for (const slot of ["sessionStore", "verificationProvider"])
    assert(
      missing.some((c) => c.source?.slot === slot && c.status === "ok"),
      slot,
    );
  assert.equal(status(missing, "env/GOOGLE_CLIENT_ID"), "warn");
  assert.equal(status(missing, "env/GOOGLE_CLIENT_SECRET"), "warn");
  assert.equal(status(missing, "env/GITHUB_CLIENT_ID"), "skip");
  assert.equal(status(missing, "setting/maxSessions"), "warn");
  assert.equal(status(missing, "setting/cookieSecure"), "warn");
  const present = check(configured, ["--all"], 0, {
    GOOGLE_CLIENT_ID: "PRIVATE_MARKER",
    GOOGLE_CLIENT_SECRET: "PRIVATE_MARKER",
  });
  assert.equal(status(present, "env/GOOGLE_CLIENT_SECRET"), "ok");
  assert.equal(status(present, "peer/@absolutejs/auth"), "ok");
  assert.equal(
    status(
      check(configured, ["--auth", "--metadata-only"]),
      "env/GOOGLE_CLIENT_ID",
    ),
    "skip",
  );
  assert.equal(
    status(
      check(
        "setup({providersConfiguration:a.providersFromEnv({google:{}},other)})",
      ),
      "env/GOOGLE_CLIENT_ID",
    ),
    "skip",
  );
  const wrong = check(
    "setup({authSessionStore:sms(opts),verificationProvider:a.createPostgresAuthSessionStore(db,decode)})",
    ["--auth"],
    1,
  );
  assert.equal(
    wrong.filter((c) => c.source?.kind === "slot" && c.status === "fail")
      .length,
    2,
  );
  const stores = check(
    "a.createAuthApplications({authSessionStore:a.createInMemoryAuthSessionStore()});a.auth({authSessionStore:a.createNeonAuthSessionStore(url,decode)});setup({authSessionStore:a.createPostgresAuthSessionStore(db,decode)})",
  );
  assert.equal(
    stores.filter((c) => c.source?.slot === "sessionStore" && c.status === "ok")
      .length,
    3,
  );
  assert(!check("void 0").some((c) => c.source));
  console.log(
    "Auth consumer passed",
    process.env.ABSOLUTE_SPEC ?? "standalone",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
