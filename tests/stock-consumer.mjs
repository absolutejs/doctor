import { withConsumer } from "./consumer.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const name = "@absolutejs/stock-images";
withConsumer(
  "--stock-images",
  {
    [name]: process.env.STOCK_SPEC ?? "0.3.0",
    "@absolutejs/stock-images-pexels": process.env.PEXELS_SPEC ?? "0.2.0",
    "@absolutejs/stock-images-unsplash": process.env.UNSPLASH_SPEC ?? "0.2.0",
  },
  ({ root, check }) => {
    for (const [extra, exit] of [
      [{}, 0],
      [{ kind: "invalid" }, 1],
      [{ contract: 2 }, 1],
      [{ pending: 1 }, 1],
      [{ quarantine: 1 }, 1],
      [{ protected: false }, 1],
      [{ scope: "bad" }, 1],
      [{ extra: "PRIVATE_MARKER" }, 1],
      [{ observedAt: 0 }, 1],
    ]) {
      writeFileSync(
        join(root, "report.json"),
        JSON.stringify({
          package: name,
          contract: 1,
          kind: "stock-readiness",
          protected: true,
          pending: 0,
          quarantine: 0,
          scope: "a".repeat(64),
          observedAt: Date.now(),
          ...extra,
        }),
      );
      const report = check(
        "",
        ["--stock-images", "--evidence", "report.json"],
        exit,
      ).find((c) => c.id.endsWith("/evidence/stock-readiness"));
      assert.equal(report?.status, exit ? "fail" : "ok");
    }
    for (const [api, suffix, opt] of [
      ["createStockImages", "", "{synthetic:true}"],
      ["managedStockImages", "", "{}"],
      ["createPexelsProvider", "-pexels", "{synthetic:true}"],
      [
        "createUnsplashProvider",
        "-unsplash",
        "{appName:'studio',singleAttempt:false,transport:send}",
      ],
    ]) {
      const list = check(
        "import {" +
          api +
          "} from '" +
          name +
          suffix +
          "';" +
          api +
          "(" +
          opt +
          ")",
        ["--stock-images" + suffix],
        1,
        { NODE_ENV: "production" },
      );
      assert(
        list.some(
          (x) => x.status === "fail" && x.id.includes("/stock-images/" + api),
        ),
      );
    }
  },
);
