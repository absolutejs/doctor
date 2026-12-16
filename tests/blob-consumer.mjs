// Run on demand after building Doctor. Only named fixtures and packages are
// installed. Never execute the application or contact an storage provider.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = mkdtempSync(join(tmpdir(), "doctor-blob-"));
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
    "@absolutejs/blob": process.env.BLOB_SPEC ?? "0.8.0",
    ...(process.env.ABSOLUTE_SPEC
      ? {
          "@absolutejs/absolute": process.env.ABSOLUTE_SPEC,
          elysia: "2.0.0-rc.1",
        }
      : {}),
  };
  function install() {
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ private: true, dependencies }),
    );
    run(root, [
      "install",
      "--ignore-scripts",
      "--omit=optional",
      "--omit=peer",
    ]);
  }
  install();
  if (process.env.ABSOLUTE_SPEC)
    writeFileSync(join(root, "absolute.config.ts"), "export default {}");
  function check(code, flags = ["--blob"], exit = 0, extra = {}) {
    writeFileSync(
      join(root, "index.ts"),
      code + ";throw Error('NEVER_EXECUTE')",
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
  const localStore =
    "import {localBlobStore as disk} from '@absolutejs/blob/local';";
  const s3 = "import * as s from '@absolutejs/blob/s3';";
  const aws =
    "import {awsS3BlobStore as store} from '@absolutejs/blob/aws-s3';store({bucket:'b',client})";
  const wrapped =
    s3 +
    "import {awsS3Client} from '@absolutejs/blob/aws-s3';s.s3BlobStore({bucket:'b',client:awsS3Client(aws)})";
  const ut =
    "import {uploadThingBlobStore as upload} from '@absolutejs/blob/uploadthing';";
  const status = (checks, suffix) =>
    checks.find((c) => c.id?.endsWith("/" + suffix))?.status;
  const slot = (checks) =>
    checks.find((c) => c.source?.slot === "store")?.status;
  const peers = [
    "@aws-sdk/client-s3",
    "@aws-sdk/lib-storage",
    "@aws-sdk/s3-request-presigner",
  ];
  const good = localStore + "disk({root:'PRIVATE_MARKER',mode:384})";
  for (const flags of [["--blob"], ["--all"]]) {
    const checks = check(good, flags);
    assert.equal(slot(checks), "ok");
    assert(
      !checks.some(
        (c) =>
          c.package === "@absolutejs/blob" &&
          ["warn", "fail"].includes(c.status),
      ),
    );
  }
  assert(!existsSync(join(root, "PRIVATE_MARKER")));
  assert.equal(
    slot(check(localStore + "disk({root:' '})", undefined, 1)),
    "fail",
  );
  assert.equal(
    status(check(localStore + "disk({root:'ok',mode:-1})"), "setting/mode"),
    "warn",
  );
  assert.equal(slot(check(localStore + "disk({...unknown})")), "skip");
  assert.equal(slot(check(s3 + "s.s3BlobStore({bucket:'b',client})")), "skip");
  assert.equal(
    slot(check(s3 + "s.s3BlobStore({bucket:'b'})", undefined, 1)),
    "fail",
  );
  assert.equal(
    slot(check(s3 + "s.s3BlobStore({bucket:'',client})", undefined, 1)),
    "fail",
  );
  assert.equal(slot(check(aws, ["--blob", "--metadata-only"])), undefined);
  for (const code of [aws, wrapped]) {
    const missing = check(code, undefined, 1);
    for (const name of peers)
      assert.equal(status(missing, "peer/" + name), "fail", name);
  }
  assert.equal(
    status(check(ut + "upload()", undefined, 1), "peer/uploadthing"),
    "fail",
  );
  run(root, [
    "-e",
    localStore +
      "const s=disk({root:'data'});await s.put('x',new Uint8Array([7]));if((await s.get('x'))[0]!==7)throw Error();await s.delete('x');if(await s.get('x')!==null)throw Error()",
  ]);
  for (const name of peers) dependencies[name] = "3.1095.0";
  dependencies.uploadthing = "7.7.4";
  install();
  const selected = check(aws);
  for (const name of peers)
    assert.equal(status(selected, "peer/" + name), "ok");
  for (const key of ["S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"])
    assert.equal(status(selected, "env/" + key), "skip");
  const key = "env/UPLOADTHING_TOKEN";
  assert.equal(status(check(ut + "upload()"), key), "warn");
  assert.equal(
    status(
      check(ut + "upload()", undefined, 0, {
        UPLOADTHING_TOKEN: "PRIVATE_MARKER",
      }),
      key,
    ),
    "ok",
  );
  for (const opts of ["token:'PRIVATE_MARKER'", "api:custom", "...unknown"])
    assert.equal(status(check(ut + "upload({" + opts + "})"), key), "skip");
  assert.equal(
    status(check(ut + "upload({acl:'PRIVATE_MARKER'})"), "setting/acl"),
    "warn",
  );
  console.log(
    "Blob consumer passed",
    process.env.ABSOLUTE_SPEC ?? "standalone",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
