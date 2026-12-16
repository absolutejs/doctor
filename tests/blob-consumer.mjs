import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--blob",
  { "@absolutejs/blob": process.env.BLOB_SPEC ?? "0.8.0" },
  ({ check, root, run, dependencies, install }) => {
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
    assert.equal(
      slot(check(s3 + "s.s3BlobStore({bucket:'b',client})")),
      "skip",
    );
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
  },
);
