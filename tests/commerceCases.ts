export const shop = {
  catalog: { status: "active", currency: "USD", id: "cat", slug: "shop" },
  listings: [
    {
      listing: {
        id: "listing",
        status: "active",
        title: "Tee",
        description: "Cotton",
        customization: {},
        customizationMode: "none",
      },
      variants: [
        {
          id: "small",
          available: true,
          priceCents: 2500,
          currency: "usd",
          inventoryPolicy: "deny",
          inventoryQuantity: 3,
        },
      ],
    },
  ],
};
const line = { listingId: "listing", variantId: "small", quantity: 2 };
const request = {
  copies: 2,
  idempotencyKey: "local",
  document: {
    id: "label",
    template: "item",
    templateVersion: 1,
    widthInches: 4,
    heightInches: 2,
    title: "Tee",
    barcode: { symbology: "code128", value: "ITEM-1", humanReadable: "ITEM-1" },
    fields: [{ label: "Size", value: "S" }],
  },
};
const json = (...args: unknown[]) =>
  args.map((x) => JSON.stringify(x)).join(",");
const pair = (a: unknown, b: unknown): [string, string] => [json(a), json(b)];
const label = pair(request, { ...request, copies: 0 });
const store =
  "{enqueue(){},claim(){},complete(){},heartbeat(){},status(){},record(){},list(){}}";
const auth = store + ",{authenticate(){}}";
const poll = { token: "PRIVATE_MARKER" };
const event = {
  kind: "finish",
  machineId: "press",
  at: "2026-12-01",
  reading: { state: "idle", at: "2026-12-01" },
};
const job = {
  bridgeId: "b",
  reference: "order",
  action: { kind: "os-print", printer: "local" },
  files: [],
};
const stock = {
  quantity: 1,
  saleEnabled: true,
  policy: { maxAgeMs: 1, uncertain: "block" },
};
const refresh =
  '{provider:{getInventory(){}},products:[{externalId:"i",skus:["s"]}],sourceId:"x",persist(){},concurrency:16}';
const level = { sku: "s", available: true, quantity: 2147483647 };
export const commerceReceivers = {
  createBridgeHandlers: auth,
  createZplPrintAdapter: "{dpi:203}",
  createBrowserPrintAdapter: "{}",
  createMemoryBridgeStore: "{}",
};
export const commerceCases: Record<string, [string, string]> = {
  resolveStorefrontCart: [json(shop, [line]), json(shop, [line, line])],
  evaluateSupplierStock: pair(stock, {
    ...stock,
    policy: { ...stock.policy, maxAgeMs: 0 },
  }),
  inventoryObservation: [
    json("src", level),
    json("src", { ...level, quantity: 2147483648 }),
  ],
  refreshSupplierInventory: [refresh, refresh.replace("16", "17")],
  calculateGs1CheckDigit: pair("123", "abc"),
  buildGs1ElementString: pair(
    [
      { ai: "01", value: "00012345600012" },
      { ai: "10", value: "LOT" },
    ],
    [{ ai: "01", value: "00012345600013" }],
  ),
  parseGs1HumanReadable: pair("(17)261201(10)LOT", "(17)26120"),
  createSscc: [json("1234567", "1234567890"), json("123", "456")],
  selectBarcodeSpec: pair(
    { identifierKind: "upc", value: "036000291452" },
    { identifierKind: "upc", value: "036000291453" },
  ),
  createBrowserPrintAdapter: ["{id:'local',transport(){}}", "{transport:1}"],
  renderBrowserLabel: label,
  "createBrowserPrintAdapter.render": pair(request, {
    ...request,
    document: { ...request.document, widthInches: 0 },
  }),
  "createBrowserPrintAdapter.print": label,
  createZplPrintAdapter: ["{dpi:300,transport(){}}", "{id:''}"],
  renderZplLabel: [json(request, 203), json(request, 0)],
  "createZplPrintAdapter.render": pair(request, {
    ...request,
    document: { ...request.document, widthInches: 0.001 },
  }),
  "createZplPrintAdapter.print": label,
  createBridgeHandlers: [auth, store + ",{authenticate:0}"],
  createBridgeSync: [auth, store + ",{authenticate(){},maxEventsPerCall:0}"],
  createMemoryBridgeStore: ["{maxEvents:1,now(){}}", "{claimTimeoutMs:-1}"],
  "createBridgeHandlers.poll": pair(poll, { ...poll, token: "" }),
  "createBridgeHandlers.report": pair(
    { ...poll, jobId: "j", result: { ok: true, detail: "accepted" } },
    { ...poll, jobId: "j", result: { ok: false, detail: "missing error" } },
  ),
  "createBridgeHandlers.telemetry": pair(
    { ...poll, events: [event] },
    { ...poll, events: [{ ...event, kind: "bad" }] },
  ),
  "createMemoryBridgeStore.claim": ['"b",1', '"b",0'],
  "createMemoryBridgeStore.complete": [
    '"j",{ok:false,error:"offline"}',
    '"j",{ok:true,error:"offline"}',
  ],
  "createMemoryBridgeStore.enqueue": pair(job, {
    ...job,
    action: { kind: "os-print" },
  }),
};
