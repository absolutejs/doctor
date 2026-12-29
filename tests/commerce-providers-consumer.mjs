import { copyFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
import coverage from "../docs/coverage.json" with { type: "json" };

const adapters = {
  customcat: [
    "createCustomCatFulfillment",
    "{apiKey:'PRIVATE_MARKER'}",
    ".getOrder('42')",
    ".getOrder('..')",
    "order ID",
  ],
  dubow: [
    "createDubowFulfillment",
    "{userId:1,password:'PRIVATE_MARKER',sandbox:true},{customerId:2,contactId:3,shipMethod:'Air'}",
    ".getOrder('42')",
    ".getOrder('00')",
    "order ID",
  ],
  easypost: [
    "createEasyPostProvider",
    "{apiKey:'PRIVATE_MARKER'}",
    ".buyLabel({shipmentId:'s',rateId:'r'})",
    ".buyLabel({shipmentId:'s'})",
    "rateId",
  ],
  nmi: [
    "createNmiPayment",
    "{profile:{gatewayBase:'https://gateway.example',features:['query']},queryKey:'PRIVATE_MARKER'}",
    ".queryTransaction('42')",
    ".queryTransaction('')",
    "reference",
  ],
  stripe: [
    "createStripePayment",
    "{secretKey:'PRIVATE_MARKER',webhookSecrets:['one','two']}",
    ".refundBySession('s','k',1)",
    ".refundBySession('s','k',0)",
    "amountCents",
  ],
};
const packages = {
  "@absolutejs/commerce": "0.40.1-beta.91",
  "@absolutejs/execution": "0.18.2",
  stripe: "22.0.0",
};
for (const name of Object.keys(adapters)) {
  const pkg = "@absolutejs/commerce-" + name;
  packages[pkg] = process.env.ADAPTER_PACKS
    ? "file:" + process.env.ADAPTER_PACKS + "/" + name + "-final.tgz"
    : coverage.find((r) => r.name === pkg).version;
}
withConsumer("--commerce", packages, ({ check, root, run }) => {
  for (const file of [
    "commerceProviderCases.json",
    "commerce-providers-runtime.mjs",
  ])
    copyFileSync(join(import.meta.dir, file), join(root, file));
  console.log(run(root, ["commerce-providers-runtime.mjs"]).trim());
  for (const [name, [api, options, valid, broken, field]] of Object.entries(
    adapters,
  )) {
    const pkg = "@absolutejs/commerce-" + name;
    const start = "import {" + api + " as make} from '" + pkg + "';";
    const flags = ["--commerce-" + name, "--production"];
    const provider = (rows) =>
      rows.filter((c) => c.id.startsWith(pkg + "/provider/"));
    const rows = check(
      start + "make(" + options + ")" + broken + ";make({})",
      flags,
      1,
    );
    assert(
      rows.some((c) => c.source?.from === pkg && c.source.factory === api),
      name + " host " + JSON.stringify(rows),
    );
    assert(
      provider(rows).some(
        (c) => c.status === "fail" && c.detail.includes(field),
      ),
      JSON.stringify(provider(rows)),
    );
    const good = check(start + "make(" + options + ")" + valid, flags);
    assert.equal(provider(good).length, 2, JSON.stringify(good));
    assert(
      provider(good).every((c) => c.status === "ok"),
      JSON.stringify(good),
    );
    const dynamic = check(start + "make(dynamic,dynamic)", flags);
    assert(
      provider(dynamic).some((c) => c.status === "skip"),
      JSON.stringify(dynamic),
    );
    console.log(name, "provider and host checks passed");
  }
});
