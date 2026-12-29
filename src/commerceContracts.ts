import type { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceMember,
} from "./source.js";
type Review = ReturnType<typeof factoryReview>;
type Value = ReturnType<ImportedCall["literal"]>;
export const commerceContracts = {
  commerce: {
    version: "0.40.1-beta.85",
    names: [
      "resolveStorefrontCart",
      "evaluateSupplierStock",
      "inventoryObservation",
      "refreshSupplierInventory",
    ],
    inspect: commerce,
  },
  "commerce-barcodes": {
    version: "0.1.1",
    names: [
      "calculateGs1CheckDigit",
      "buildGs1ElementString",
      "parseGs1HumanReadable",
      "createSscc",
      "selectBarcodeSpec",
    ],
    inspect: barcodes,
  },
  "commerce-barcode-adapter-browser": {
    version: "0.1.1",
    names: ["createBrowserPrintAdapter", "renderBrowserLabel"],
    methods: { createBrowserPrintAdapter: ["render", "print"] },
    inspect: browser,
  },
  "commerce-barcode-adapter-zpl": {
    version: "0.1.1",
    names: ["createZplPrintAdapter", "renderZplLabel"],
    methods: { createZplPrintAdapter: ["render", "print"] },
    inspect: zpl,
  },
  "commerce-machines": {
    version: "0.3.0-beta.5",
    names: [
      "createBridgeHandlers",
      "createBridgeSync",
      "createMemoryBridgeStore",
    ],
    methods: {
      createBridgeHandlers: ["poll", "report", "telemetry"],
      createMemoryBridgeStore: ["claim", "complete", "enqueue"],
    },
    inspect: machines,
  },
};
const text = (v: Value) => typeof v === "string" && !!v.trim();
const string = (v: Value) => typeof v === "string";
const bool = (v: Value) => typeof v === "boolean";
const positive = (v: Value) =>
  typeof v === "number" && Number.isFinite(v) && v > 0;
const integer =
  (min = 1, max = Number.MAX_SAFE_INTEGER) =>
  (v: Value) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const choice =
  (...names: string[]) =>
  (v: Value) =>
    typeof v === "string" && names.includes(v);
function check(
  r: Review,
  key: string,
  v: Value,
  valid: (v: Value) => boolean,
  optional = false,
) {
  if (v === unknown) r.pending.add(key);
  else if (!(optional && v === absent) && !valid(v))
    r.errors.add("Invalid " + key);
}
function field(
  r: Review,
  key: string,
  valid: (v: Value) => boolean,
  optional = false,
) {
  if (r.structured(key)) r.errors.add("Invalid " + key);
  else check(r, key, r.get(key), valid, optional);
}
function list(r: Review, c: ImportedCall, key: string) {
  const items = c.members?.(key, "list");
  if (!items) {
    if (
      r.get(key) === unknown &&
      !c.objectLiteral?.(key) &&
      c.callback?.(key) !== true
    )
      r.pending.add(key);
    else r.errors.add("Supply an array for " + key);
  }
  return items;
}
function findBy(
  r: Review,
  rows: SourceMember[] | undefined,
  key: string,
  id: Value,
  label: string,
) {
  if (id === unknown || !rows) return;
  const match = rows.find((x) => x.literal(key) === id);
  if (!match) {
    if (rows.some((x) => x.literal(key) === unknown)) r.pending.add(label);
    else r.errors.add("Unknown " + label);
  }
  return match;
}
function cart(r: Review, c: ImportedCall) {
  if (c.invalidOptions) r.errors.add("Supply a storefront object");
  const count = c.argumentArrayLength?.(1);
  if (count !== undefined && (count === 0 || count > 100)) {
    r.errors.add("Use 1 to 100 cart lines");
    return;
  }
  const input = c.argumentMembers?.(1, "$self", "list");
  const items = list(r, c, "listings");
  field(r, "catalog.status", choice("active"));
  field(r, "catalog.currency", text);
  if (!input) {
    if (
      c.argumentLiteral!(1) === unknown &&
      !c.argumentMembers?.(1, "$self", "registry")
    )
      r.pending.add("cart lines");
    else r.errors.add("Supply a cart line array");
    return;
  }

  const demand = new Map<string, number>();
  let total = 0;
  for (const line of input) {
    const get = line.literal,
      id = get("variantId"),
      quantity = get("quantity");
    check(r, "listing ID", get("listingId"), text);
    check(r, "variant ID", id, text);
    check(r, "quantity (1 to 1000)", quantity, integer(1, 1000));
    const entry = findBy(r, items, "listing.id", get("listingId"), "listing");
    if (!entry) continue;
    check(
      r,
      "listing status",
      entry.literal("listing.status"),
      choice("active"),
    );
    const variants = entry.items?.("variants");
    if (!variants) {
      if (entry.literal("variants") === unknown) r.pending.add("variants");
      else r.errors.add("Supply listing variants");
    }
    const variant = findBy(r, variants, "id", id, "variant");
    if (!variant) continue;
    check(
      r,
      "variant availability",
      variant.literal("available"),
      (v) => v === true,
    );
    const inventory = variant.literal("inventoryPolicy");
    if (inventory === unknown) r.pending.add("inventory policy");
    if (
      inventory === "deny" &&
      typeof id === "string" &&
      typeof quantity === "number"
    ) {
      const count = (demand.get(id) ?? 0) + quantity;
      demand.set(id, count);
      check(
        r,
        "inventory for combined cart lines",
        variant.literal("inventoryQuantity"),
        integer(count),
      );
    }
    const base = entry.literal("listing.basePriceCents");
    const useVariant = base === absent || base === null;
    const price = useVariant ? variant.literal("priceCents") : base;
    check(r, "unit price in cents", price, integer(0));
    if (useVariant) {
      const currency = variant.literal("currency"),
        expected = r.get("catalog.currency");
      check(r, "variant currency", currency, text);
      if (
        typeof currency === "string" &&
        typeof expected === "string" &&
        currency.toUpperCase() !== expected.toUpperCase()
      )
        r.errors.add("Match variant currency to the catalog");
    }
    if (typeof price === "number" && typeof quantity === "number") {
      total += price * quantity;
      if (!Number.isSafeInteger(total))
        r.errors.add("Keep cart totals within safe integer cents");
    }
  }
}
function commerce(r: Review, c: ImportedCall) {
  if (c.name === "inventoryObservation") {
    check(r, "source ID", c.argumentLiteral!(0), text);
    check(r, "supplier SKU", c.argumentLiteral!(1, "sku"), text);
    check(r, "availability", c.argumentLiteral!(1, "available"), bool);
    check(
      r,
      "inventory quantity",
      c.argumentLiteral!(1, "quantity"),
      (v) => v === null || integer(0, 2147483647)(v),
      true,
    );
    check(
      r,
      "inventory transport",
      c.argumentLiteral!(1, "transport"),
      choice("api", "file", "manual"),
      true,
    );
    const at = c.argumentLiteral!(1, "updatedAt"),
      received = c.argumentLiteral!(2);
    if (at === unknown || received === unknown)
      r.pending.add("inventory timestamps");
    if (
      typeof at === "string" &&
      (!Number.isFinite(Date.parse(at)) ||
        (typeof received === "string" && Date.parse(at) > Date.parse(received)))
    )
      r.warnings.add("The supplier timestamp will be discarded");
    return;
  }
  if (c.name === "resolveStorefrontCart") return cart(r, c);
  if (!r.object("$self")) return;
  if (c.name === "evaluateSupplierStock") {
    field(r, "quantity", integer());
    field(r, "saleEnabled", bool);
    field(r, "policy.uncertain", choice("block", "allow-review"));
    field(r, "policy.maxAgeMs", positive, true);
    if (r.get("saleEnabled") === true && r.get("policy.maxAgeMs") === absent)
      r.warnings.add(
        "Set a stock freshness window before treating supplier inventory as available",
      );
    return;
  }
  r.text("sourceId");
  r.callback("persist");
  r.callback("progress", true);
  field(r, "concurrency", integer(1, 16), true);
  if (r.object("provider")) {
    const fns = [
      "getInventory",
      "getProductInventory",
      "getCatalogInventory",
    ].map((k) => c.callback?.("provider." + k));
    if (fns.includes(false)) r.errors.add("Use inventory callbacks");
    if (!fns.includes(true)) {
      if (fns.includes(unknown)) r.pending.add("inventory callbacks");
      else r.errors.add("Supply a catalog, product or SKU inventory lookup");
    }
  }
  for (const p of list(r, c, "products") ?? []) {
    check(r, "product external ID", p.literal("externalId"), text);
    const skus = p.items?.("skus");
    if (!skus) {
      if (p.literal("skus") === unknown) r.pending.add("product SKUs");
      else r.errors.add("Supply product SKUs");
    }
    for (const sku of skus ?? []) check(r, "SKU", sku.literal("$self"), text);
  }
}
// GS1 Modulo 10 includes the check digit at weight one.
function validCode(digits: string, lengths: number[]) {
  if (!lengths.includes(digits.length) || !/^[0-9]+$/.test(digits))
    return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++)
    sum += Number(digits[digits.length - 1 - i]) * (i % 2 ? 3 : 1);
  return sum % 10 === 0;
}
function element(r: Review, ai: Value, v: Value) {
  check(r, "GS1 data", v, (x) => typeof x === "string" && x.length > 0);
  if (ai === unknown) {
    r.pending.add("application identifier");
    return;
  }
  if (
    typeof ai !== "string" ||
    ![
      "00",
      "01",
      "02",
      "10",
      "11",
      "13",
      "15",
      "17",
      "20",
      "21",
      "22",
      "30",
      "37",
      "240",
      "241",
    ].includes(ai)
  ) {
    r.errors.add("Unsupported GS1 application identifier");
    return;
  }
  if (typeof v !== "string") return;
  let valid: boolean;
  switch (ai) {
    case "00":
      valid = validCode(v, [18]);
      break;
    case "01":
    case "02":
      valid = validCode(v, [14]);
      break;
    case "11":
    case "13":
    case "15":
    case "17":
      valid = /^\d{6}$/.test(v);
      break;
    case "20":
      valid = /^\d{2}$/.test(v);
      break;
    case "30":
    case "37":
      valid = /^\d{1,8}$/.test(v);
      break;
    case "240":
    case "241":
      valid = v.length <= 30;
      break;
    default:
      valid = v.length <= 20;
  }
  if (!valid)
    r.errors.add("Invalid GS1 length, digits or check digit for AI " + ai);
}
function human(r: Review, v: string) {
  let matched = false;
  for (const m of v.matchAll(/\((\d{2,3})\)([^()]*)/g)) {
    matched = true;
    element(r, m[1]!, m[2]!);
  }
  if (!matched) r.errors.add("Use parenthesized GS1 application identifiers");
}
function barcodes(r: Review, c: ImportedCall) {
  const first = c.argumentLiteral!(0);
  if (c.name === "calculateGs1CheckDigit")
    return field(r, "$self", (v) => typeof v === "string" && /^\d+$/.test(v));
  if (c.name === "createSscc") {
    const serial = c.argumentLiteral!(1);
    check(r, "company prefix", first, string);
    check(r, "serial reference", serial, string);
    if (
      typeof first === "string" &&
      typeof serial === "string" &&
      (first + serial).replace(/\D/g, "").length !== 17
    )
      r.errors.add("Use 17 combined SSCC digits before the check digit");
    return;
  }
  if (c.name === "buildGs1ElementString") {
    const elements = list(r, c, "$self");
    if (elements?.length === 0) r.errors.add("Supply at least one GS1 element");
    for (const item of elements ?? [])
      element(r, item.literal("ai"), item.literal("value"));
    return;
  }
  if (c.name === "parseGs1HumanReadable") {
    if (typeof first === "string") human(r, first);
    else field(r, "$self", text);
    return;
  }
  if (!r.object("$self")) return;
  field(
    r,
    "identifierKind",
    choice(
      "digital-link",
      "ean",
      "gs1-elements",
      "gtin",
      "internal",
      "lot",
      "serial",
      "supplier",
      "upc",
    ),
  );
  field(r, "value", text);
  const value = r.get("value"),
    kind = r.get("identifierKind");
  if (typeof value !== "string") return;
  if (kind === "gs1-elements") human(r, value.trim());
  if (kind === "gtin" || kind === "ean" || kind === "upc") {
    const lengths =
      kind === "ean" ? [8, 13] : kind === "upc" ? [12] : [8, 12, 13, 14];
    if (!validCode(value.replace(/\D/g, ""), lengths))
      r.errors.add("Check the digit count and GS1 check digit");
  }
}
function adapter(r: Review, c: ImportedCall) {
  if (r.get("$self") === absent) return;
  if (!r.object("$self")) return;
  field(r, "id", text, true);
  r.callback("transport", true);
}
function label(r: Review, c: ImportedCall) {
  if (!r.object("$self")) return;
  r.text("idempotencyKey");
  field(r, "copies", integer());
  field(r, "printer", text, true);
  if (!r.object("document")) return;
  for (const k of ["id", "template", "title"]) r.text("document." + k);
  field(r, "document.templateVersion", integer());
  for (const k of ["widthInches", "heightInches"])
    field(r, "document." + k, positive);
  const fields = list(r, c, "document.fields");
  for (const item of fields ?? []) {
    check(r, "label field", item.literal("label"), string, true);
    check(r, "field value", item.literal("value"), string);
  }
  if (r.object("document.barcode")) {
    const key = "document.barcode.";
    field(
      r,
      key + "symbology",
      choice(
        "code128",
        "datamatrix",
        "ean13",
        "ean8",
        "gs1-128",
        "gs1-datamatrix",
        "itf14",
        "qr",
        "upca",
      ),
    );
    field(r, key + "humanReadable", string);
    field(r, key + "value", text);
    const sym = r.get(key + "symbology"),
      value = r.get(key + "value");
    const lengths = new Map([
      ["upca", 12],
      ["ean8", 8],
      ["ean13", 13],
      ["itf14", 14],
    ]);
    const length = typeof sym === "string" ? lengths.get(sym) : undefined;
    if (length && typeof value === "string" && !validCode(value, [length]))
      r.errors.add("Use the complete numeric identifier with its check digit");
  }
  return fields;
}
function browser(r: Review, c: ImportedCall) {
  if (c.name === "createBrowserPrintAdapter" && !c.method) return adapter(r, c);
  label(r, c);
}
function zpl(r: Review, c: ImportedCall) {
  if (c.name === "createZplPrintAdapter" && !c.method) {
    adapter(r, c);
    const dpi = r.get("dpi");
    if (dpi === unknown) r.pending.add("dpi");
    else if (dpi !== absent && !positive(dpi))
      r.warnings.add("Set a positive printer DPI");
    return;
  }
  const fields = label(r, c);
  const dpi = c.method ? c.receiverLiteral!("dpi") : c.argumentLiteral!(1);
  check(r, "printer DPI", dpi, positive, true);
  for (const key of ["widthInches", "heightInches"]) {
    const inches = r.get("document." + key);
    if (
      typeof inches === "number" &&
      (typeof dpi === "number" || dpi === absent) &&
      !integer()(Math.round(inches * (dpi === absent ? 203 : dpi)))
    )
      r.errors.add("Use dimensions that produce positive whole printer dots");
  }
  if (fields && fields.length > 3)
    r.warnings.add("ZPL renders only the first three detail fields");
  const value = r.get("document.barcode.value");
  if (typeof value === "string" && /[~^_]/.test(value))
    r.warnings.add(
      "ZPL replaces caret, tilde and underscore with spaces in barcode data",
    );
}
function result(r: Review, c: ImportedCall, index: number, prefix: string) {
  const get = (key: string) => c.argumentLiteral!(index, prefix + key);
  const ok = get("ok");
  check(r, "send result status", ok, bool);
  if (typeof ok === "boolean") {
    const key = ok ? "detail" : "error";
    check(r, "send result " + key, get(key), string);
  }
}
function machines(r: Review, c: ImportedCall) {
  if (c.name === "createMemoryBridgeStore") {
    if (c.method === "claim" || c.method === "complete") {
      check(
        r,
        c.method === "claim" ? "bridge ID" : "job ID",
        c.argumentLiteral!(0),
        text,
      );
      if (c.method === "claim")
        check(r, "claim limit", c.argumentLiteral!(1), integer());
      else result(r, c, 1, "");
      return;
    }
    if (c.method === "enqueue") {
      if (!r.object("$self")) return;
      r.text("bridgeId");
      r.text("reference");
      field(r, "action.kind", choice("folder", "raw-tcp", "ipp", "os-print"));
      switch (r.get("action.kind")) {
        case "folder":
          r.text("action.path");
          break;
        case "raw-tcp":
          r.text("action.host");
          field(r, "action.port", integer(1, 65535), true);
          break;
        case "ipp":
          r.text("action.url");
          break;
        case "os-print":
          r.text("action.printer");
          break;
      }
      for (const file of list(r, c, "files") ?? []) {
        for (const key of ["filename", "mime", "bytesBase64"])
          check(r, "bridge file " + key, file.literal(key), string);
      }
      return;
    }
    if (r.get("$self") === absent || !r.object("$self")) return;
    for (const key of ["onlineWindowMs", "claimTimeoutMs", "maxEvents"])
      r.limit(key);
    r.callback("now", true);
    return;
  }
  if (!c.method) {
    if (r.object("$self")) {
      for (const key of ["enqueue", "claim", "complete", "heartbeat", "status"])
        r.callback(key);
      for (const key of ["list", "pending", "readings", "record", "records"])
        r.callback(key, true);
    }
    const auth = c.argumentField!(1, "authenticate")!.callback;
    if (auth === unknown) r.pending.add("authenticate");
    else if (auth !== true)
      r.errors.add("Supply authenticate in the second argument");
    const limit =
      c.name === "createBridgeSync" ? "maxEventsPerCall" : "maxJobsPerPoll";
    check(r, limit, c.argumentLiteral!(1, limit), integer(), true);
    return;
  }
  if (!r.object("$self")) return;
  r.text("token");
  if (c.method === "report") {
    r.text("jobId");
    result(r, c, 0, "result.");
  } else if (c.method === "telemetry") {
    const events = list(r, c, "events");
    if (c.receiverCallback?.("record") === absent)
      r.errors.add("Provide a record callback for telemetry");
    for (const event of events ?? []) {
      const get = event.literal;
      for (const key of ["machineId", "at", "reading.at"])
        check(r, "event " + key, get(key), text);
      check(
        r,
        "event kind",
        get("kind"),
        choice("start", "progress", "finish", "error"),
      );
      check(
        r,
        "reading state",
        get("reading.state"),
        choice("idle", "running", "paused", "error", "offline", "unknown"),
      );
      check(r, "reference", get("reference"), string, true);
    }
  } else if (r.get("info") !== absent && r.object("info")) {
    for (const k of ["version", "platform", "hostname"]) r.text("info." + k);
    for (const cap of list(r, c, "info.capabilities") ?? [])
      check(
        r,
        "bridge capability",
        cap.literal("$self"),
        choice("folder", "raw-tcp", "ipp", "os-print"),
      );
  }
}
