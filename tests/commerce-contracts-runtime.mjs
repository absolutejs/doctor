import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  resolveStorefrontCart,
  inventoryObservation,
  evaluateSupplierStock,
  refreshSupplierInventory,
} from "@absolutejs/commerce";
import {
  selectBarcodeSpec,
  createSscc,
  validateSscc,
  buildGs1ElementString,
  parseGs1HumanReadable,
  parseGs1ElementString,
} from "@absolutejs/commerce-barcodes";
import { createBrowserPrintAdapter } from "@absolutejs/commerce-barcode-adapter-browser";
import { createZplPrintAdapter } from "@absolutejs/commerce-barcode-adapter-zpl";
import {
  createBridgeHandlers,
  createBridgeSync,
  createMemoryBridgeStore,
} from "@absolutejs/commerce-machines";
const { shop } = JSON.parse(readFileSync("cases.json", "utf8"));
const line = { listingId: "listing", variantId: "small", quantity: 1 };
assert.equal(resolveStorefrontCart(shop, [line, line]).subtotalCents, 5000);
assert.throws(
  () => resolveStorefrontCart(shop, [line, { ...line, quantity: 3 }]),
  /variant_unavailable/,
);
shop.listings[0].variants[0].inventoryQuantity = 1000;
assert.equal(
  resolveStorefrontCart(shop, Array(100).fill(line)).subtotalCents,
  250000,
);
assert.throws(
  () => resolveStorefrontCart(shop, Array(101).fill(line)),
  /cart_too_large/,
);
assert.throws(
  () => resolveStorefrontCart(shop, [{ ...line, quantity: 1001 }]),
  /quantity_invalid/,
);
const level = { sku: "s", available: true, updatedAt: "2026-01-01T00:00:00Z" };
assert.throws(() =>
  inventoryObservation("supplier", { ...level, quantity: 2147483648 }),
);
assert.equal(
  inventoryObservation("supplier", level, "2025-01-01").observedAt,
  null,
);
const observation = inventoryObservation("supplier", level, "2026-01-01");
const stock = {
  saleEnabled: true,
  quantity: 1,
  policy: { maxAgeMs: 100, uncertain: "block" },
  observation,
  now: Date.parse(level.updatedAt) + 100,
};
assert.equal(evaluateSupplierStock(stock).state, "stale");
assert.equal(
  evaluateSupplierStock({ ...stock, now: stock.now - 1 }).purchasable,
  true,
);
await assert.rejects(
  refreshSupplierInventory({
    provider: { getInventory() {} },
    concurrency: 17,
  }),
  /concurrency/,
);
const barcode = selectBarcodeSpec({
  identifierKind: "upc",
  value: "036000291452",
});
assert.equal(barcode.symbology, "upca");
assert.throws(() =>
  selectBarcodeSpec({ identifierKind: "upc", value: "036000291453" }),
);
assert(validateSscc(createSscc("1234567", "1234567890")));
assert.throws(() => createSscc("123", "456"));
const elements = parseGs1HumanReadable("(01)00012345600012(10)LOT(21)123");
assert.deepEqual(
  parseGs1ElementString(buildGs1ElementString(elements).elementString),
  elements,
);
assert.throws(() => parseGs1HumanReadable("(01)00012345600013"));
const request = {
  copies: 2,
  idempotencyKey: "local",
  document: {
    id: "label",
    barcode: { symbology: "code128", humanReadable: "SKU", value: "SKU_1" },
    widthInches: 4,
    heightInches: 2,
    title: "<Tee>",
    template: "item",
    templateVersion: 1,
    fields: ["one", "two", "three", "four"].map((value) => ({ value })),
  },
};
const browser = createBrowserPrintAdapter();
const html = browser.render(request);
assert.equal(html.match(/<main /g).length, 2);
assert(html.includes("&lt;Tee&gt;") && html.includes("four"));
assert.equal((await browser.print(request)).status, "accepted");
let sent;
const zebra = createZplPrintAdapter({
  dpi: 300,
  transport: async (zpl) => {
    sent = zpl;
    return { externalId: "local" };
  },
});
const zpl = zebra.render(request);
assert(
  zpl.includes("^PW1200^LL600") &&
    zpl.includes("^PQ2,") &&
    zpl.includes("SKU 1") &&
    !zpl.includes("four"),
);
assert.equal((await zebra.print(request)).externalId, "local");
assert.equal(sent, zpl);
assert.equal((await createZplPrintAdapter().print(request)).status, "accepted");
const store = createMemoryBridgeStore({ maxEvents: 1 });
const auth = {
  authenticate: async (token) => (token === "local" ? { bridgeId: "b" } : null),
};
const bridge = createBridgeHandlers(store, auth);
const sync = createBridgeSync(store, auth);
await assert.rejects(sync.authenticate("invalid"));
assert.equal((await bridge.poll({ token: "invalid" })).error, "unauthorized");
const job = await store.enqueue({
  bridgeId: "b",
  action: { kind: "os-print", printer: "local" },
  reference: "order",
  files: [],
});
assert.equal((await bridge.poll({ token: "local" })).jobs[0].id, job.id);
const report = {
  token: "local",
  jobId: job.id,
  result: { ok: false, detail: "bad" },
};
assert.equal((await bridge.report(report)).error, "invalid-result");
assert(
  (await bridge.report({ ...report, result: { ok: true, detail: "local" } }))
    .ok,
);
assert.equal((await store.pending("b")).length, 0);
const event = {
  kind: "finish",
  machineId: "press",
  at: "2026-12-01",
  reading: { state: "idle", at: "2026-12-01" },
};
assert.equal(
  (await bridge.telemetry({ token: "local", events: [event, {}] })).recorded,
  1,
);
assert.equal(
  (await bridge.telemetry({ token: "local", events: [{}] })).error,
  "invalid-events",
);
console.log("Five local Commerce runtime fixtures passed");
