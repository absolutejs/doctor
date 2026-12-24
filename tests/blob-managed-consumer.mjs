import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
withConsumer(
  "--blob",
  { "@absolutejs/blob": process.env.BLOB_SPEC ?? "0.10.0" },
  ({ check }) => {
    const local = "import {localBlobStore} from '@absolutejs/blob/local';";
    const managed =
      "import {managedBlobStore} from '@absolutejs/blob/managed';";
    for (const [source, exit] of [
      [local + "localBlobStore({root:'disk'})", 1],
      [local + "localBlobStore({root:'disk',access:'infrastructure'})", 0],
      [managed + "managedBlobStore({backend:'disk',store,catalog})", 1],
      [
        managed +
          "managedBlobStore({backend:'disk',store,catalog,identity:async()=>scope,authorize:async()=>false,verify:async()=>false})",
        0,
      ],
    ]) {
      const checks = check(source, ["--blob"], exit);
      assert.equal(
        checks.find((c) => c.source?.slot === "store")?.status,
        exit ? "fail" : source.startsWith(managed) ? "skip" : "ok",
      );
    }
  },
);
