import assert from "node:assert/strict";
import { withConsumer } from "./consumer.mjs";
const spec = (name, v) =>
  process.env.COMMERCE_PACKS
    ? "file:" + process.env.COMMERCE_PACKS + "/" + name + ".tgz"
    : v;
withConsumer(
  "--commerce",
  {
    "@absolutejs/commerce": spec("commerce", "0.40.1-beta.67"),
    "@absolutejs/commerce-stripe": spec("stripe", "0.25.1-beta.17"),
    "@absolutejs/commerce-resend": spec("resend", "0.19.19-beta.6"),
    "@absolutejs/commerce-easypost": spec("easypost", "0.19.19-beta.5"),
    "@absolutejs/commerce-barcodes": spec("barcodes", "0.1.1"),
    "@absolutejs/commerce-barcode-adapter-browser": spec("browser", "0.1.1"),
    "@absolutejs/commerce-barcode-adapter-zpl": spec("zpl", "0.1.1"),
  },
  ({ check, install, dependencies, root, run }) => {
    const stripe =
      "import {createStripePayment as charge} from '@absolutejs/commerce-stripe';";
    const checkout =
      "import {createStorefrontCheckout as checkout} from '@absolutejs/commerce';";
    const email =
      "import {createResendEmailProvider as email} from '@absolutejs/commerce-resend';";
    const ship =
      "import {createEasyPostProvider as ship} from '@absolutejs/commerce-easypost';";
    const browser =
      "import {createBrowserPrintAdapter as html} from '@absolutejs/commerce-barcode-adapter-browser';";
    const zpl =
      "import * as Zebra from '@absolutejs/commerce-barcode-adapter-zpl';";
    const print = ["--commerce-barcodes"];
    const status = (checks, suffix) =>
      checks.find((c) => c.id?.endsWith("/" + suffix))?.status;
    const selected = (checks, api) =>
      checks.find((c) => c.source?.api === api)?.status;
    const cart =
      "idempotencyKey:'checkout-one',successUrl:'https://shop.test/paid',cancelUrl:'https://shop.test/back',storefront:catalog,input:[{quantity:1}],";
    const good =
      stripe +
      checkout +
      "const payment=charge({secretKey:'PRIVATE_MARKER',webhookSecrets:['PRIVATE_MARKER']});checkout({" +
      cart +
      "payment})";
    assert.equal(status(check(good, undefined, 1), "peer/stripe"), "fail");
    assert.equal(
      status(
        check(browser + "html()", print, 1),
        "peer/@absolutejs/commerce-barcodes-bwip",
      ),
      "fail",
    );
    assert(!check("void 0").some((c) => c.source));
    assert(!check("void 0", print).some((c) => c.source));
    dependencies.stripe = "22.3.2";
    dependencies["@absolutejs/commerce-barcodes-bwip"] = "0.1.0";
    install();
    for (const flags of [["--commerce"], ["--all"]]) {
      const r = check(good, flags);
      assert.equal(selected(r, "createStripePayment"), "ok");
      assert.equal(selected(r, "createStorefrontCheckout"), "ok");
      assert(!r.some((c) => c.id?.includes("/env/") && c.status === "warn"));
    }
    assert(
      !check(good, ["--commerce", "--metadata-only"]).some((c) => c.source),
    );
    assert.equal(
      selected(
        check(
          checkout +
            ship +
            "checkout({" +
            cart +
            "payment:ship({apiKey:'PRIVATE_MARKER'})})",
          undefined,
          1,
        ),
        "createStorefrontCheckout",
      ),
      "fail",
    );
    assert.equal(
      selected(
        check(checkout + "checkout({" + cart + "payment:custom()})"),
        "createStorefrontCheckout",
      ),
      "skip",
    );
    check(checkout + "checkout({})", undefined, 1);
    for (const flags of [["--commerce"], ["--commerce-stripe"]]) {
      check(stripe + "charge({secretKey:'ok',webhookSecrets:[]})", flags, 1);
      check(
        stripe +
          "charge({secretKey:'ok',webhookSecret:'ok',webhookSecrets:[]})",
        flags,
      );
    }
    check(email + "email({apiKey:'PRIVATE_MARKER'})", undefined, 1);
    check(ship + "ship({apiKey:''})", undefined, 1);
    const keys =
      email +
      ship +
      "email({apiKey:Bun.env.RESEND_API_KEY,from:'x'});ship({apiKey:process.env.EASYPOST_API_KEY??''})";
    const absent = check(keys),
      present = check(keys, undefined, 0, {
        RESEND_API_KEY: "PRIVATE_MARKER",
        EASYPOST_API_KEY: "PRIVATE_MARKER",
      });
    for (const key of ["RESEND_API_KEY", "EASYPOST_API_KEY"]) {
      assert.equal(status(absent, "env/" + key), "warn");
      assert.equal(status(present, "env/" + key), "ok");
    }
    assert.equal(
      selected(check(browser + "html()", print), "createBrowserPrintAdapter"),
      "ok",
    );
    check(browser + "html({transport:true})", print, 1);
    check(zpl + "Zebra.createZplPrintAdapter({id:''})", print, 1);
    assert.equal(
      status(
        check(zpl + "Zebra.createZplPrintAdapter({dpi:0})", print),
        "setting/dpi",
      ),
      "warn",
    );
    assert.equal(
      selected(
        check(zpl + "Zebra.createZplPrintAdapter({transport:fn})", print),
        "createZplPrintAdapter",
      ),
      "skip",
    );
    run(root, [
      "-e",
      browser +
        zpl +
        `
 const request={copies:1,idempotencyKey:'offline',document:{barcode:{symbology:'code128',value:'UNIT-1',humanReadable:'UNIT-1'},title:'Unit',template:'unit',templateVersion:1,fields:[],widthInches:4,heightInches:2}};
 for(const build of [html,Zebra.createZplPrintAdapter]){
 const manual=await build().print(request); if(manual.status!=='accepted'||!manual.metadata.manual)throw Error();
 let calls=0;const transport=async data=>{if(data.length)calls++;return {}};
 const delivered=await build({transport}).print(request);if(delivered.status!=='printed'||calls!==1)throw Error();
 }`,
    ]);
    console.log(
      "Commerce consumer passed",
      process.env.ABSOLUTE_SPEC ?? "standalone",
    );
  },
);
