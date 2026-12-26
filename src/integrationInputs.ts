import { absent, unknown } from "./source.js";
import type { Input } from "./packageChecks.js";

type Value = ReturnType<Input["get"]>;
export function validate(
  r: Input,
  v: Value,
  label: string,
  valid: (v: Value) => boolean,
) {
  if (v === unknown) r.pending.add(label);
  else if (!valid(v)) r.errors.add("Provide " + label);
}
export function choice(r: Input, key: string, values: string[]) {
  validate(
    r,
    r.get(key),
    key + " (" + values.join(", ") + ")",
    (v) => typeof v === "string" && values.includes(v),
  );
}
export function flag(r: Input, key: string, optional = true) {
  if (optional && r.get(key) === absent) return;
  validate(r, r.get(key), "a boolean " + key, (v) => typeof v === "boolean");
}
export function list(r: Input, index: number, key = "$self") {
  const items = r.call.argumentMembers?.(index, key, "list");
  if (!items) {
    const label = key === "$self" ? "argument " + (index + 1) : key;
    if (
      r.call.argumentLiteral?.(index, key === "$self" ? undefined : key) ===
        unknown &&
      !r.call.argumentMembers?.(index, key, "registry") &&
      r.call.argumentCallback?.(index) !== true
    )
      r.pending.add(label);
    else r.errors.add("Supply an array for " + label);
  }
  return items;
}
export function numberIn(
  min: number,
  max = Number.MAX_SAFE_INTEGER,
  integer = true,
) {
  return (v: Value) =>
    typeof v === "number" &&
    Number.isFinite(v) &&
    (!integer || Number.isSafeInteger(v)) &&
    v >= min &&
    v <= max;
}
export const nonblank = (v: Value) => typeof v === "string" && !!v.trim();
export function arg(r: Input, index: number, key?: string) {
  return r.call.argumentLiteral ? r.call.argumentLiteral(index, key) : unknown;
}

export function absolute(r: Input) {
  r.endpoint("baseUrl", true);
  const headers = r.call.callback?.("headers");
  if (r.get("headers") !== absent && headers !== true && r.object("headers")) {
    for (const item of r.call.members?.("headers", "registry") ?? [])
      validate(
        r,
        item.literal("$self"),
        "string header values",
        (v) => typeof v === "string",
      );
  }
}
const capabilities = [
  "site.read",
  "site.deploy",
  "site.configure",
  "site.data.read",
  "site.data.manage",
  "site.secrets.manage",
  "site.security.read",
  "site.security.respond",
  "site.security.remediate",
  "site.team.manage",
  "site.delete",
];
const roles = new Map([
  ["owner", capabilities],
  ["administrator", capabilities.slice(0, -1)],
  [
    "security",
    [
      "site.read",
      "site.security.read",
      "site.security.respond",
      "site.security.remediate",
    ],
  ],
  ["developer", capabilities.slice(0, 7)],
  ["viewer", ["site.read", "site.data.read", "site.security.read"]],
]);
export function admin(r: Input) {
  const role = arg(r, 0),
    cap = arg(r, 1);
  validate(
    r,
    role,
    "a site admin role",
    (v) => typeof v === "string" && roles.has(v),
  );
  validate(
    r,
    cap,
    "a supported site capability",
    (v) => typeof v === "string" && capabilities.includes(v),
  );
  if (
    typeof role === "string" &&
    typeof cap === "string" &&
    roles.has(role) &&
    !roles.get(role)?.includes(cap)
  )
    r.errors.add(
      "The role lacks the requested capability. Check the authorization policy",
    );
}
export function collectibles(r: Input) {
  validate(r, arg(r, 0), "a string seed", (v) => typeof v === "string");
  const catalog = list(r, 1),
    seen = new Set<string>();
  if (!catalog?.length && catalog) r.errors.add("Supply at least one edition");
  for (const item of catalog ?? []) {
    const key = item.literal("key");
    validate(
      r,
      key,
      "a unique edition key",
      (v) => nonblank(v) && !seen.has(String(v)),
    );
    if (typeof key === "string") seen.add(key);
    validate(r, item.literal("label"), "an edition label", nonblank);
    validate(r, item.literal("supply"), "positive integer supply", numberIn(1));
    validate(
      r,
      item.literal("weight"),
      "positive weight",
      numberIn(Number.MIN_VALUE, Infinity, false),
    );
  }
  if (arg(r, 2) !== absent)
    validate(r, arg(r, 2), "a namespace string", (v) => typeof v === "string");
  if (arg(r, 3) !== absent)
    validate(r, arg(r, 3), "a nonnegative attempt", numberIn(0));
}
export function barcode(r: Input) {
  choice(r, "symbology", [
    "code128",
    "datamatrix",
    "ean13",
    "ean8",
    "gs1-128",
    "gs1-datamatrix",
    "itf14",
    "qr",
    "upca",
  ]);
  validate(
    r,
    r.get("humanReadable"),
    "humanReadable text",
    (v) => typeof v === "string",
  );
  for (const k of ["heightMillimeters", "scale", "textSize"])
    if (arg(r, 1, k) !== absent)
      validate(
        r,
        arg(r, 1, k),
        "positive " + k,
        numberIn(Number.MIN_VALUE, Infinity, false),
      );
  if (arg(r, 1, "includeText") !== absent)
    validate(
      r,
      arg(r, 1, "includeText"),
      "boolean includeText",
      (v) => typeof v === "boolean",
    );
}
export function programs(r: Input) {
  validate(r, arg(r, 0), "nonnegative total cents", numberIn(0));
  const lines = list(r, 1);
  if (lines?.length === 0) r.errors.add("Supply kit lines");
  const ids = new Set<string>();
  for (const line of lines ?? []) {
    const id = line.literal("id");
    if (typeof id === "string") {
      if (ids.has(id)) r.errors.add("Use unique kit line IDs");
      ids.add(id);
    }
    validate(r, line.literal("id"), "a kit line ID", nonblank);
    validate(r, line.literal("quantity"), "a positive quantity", numberIn(1));
    validate(
      r,
      line.literal("unitPriceCents"),
      "nonnegative unit cents",
      numberIn(0),
    );
  }
}
export function stores(r: Input) {
  for (const k of [
    "saleCents",
    "productionCents",
    "paymentFeeCents",
    "quantity",
  ])
    if (r.required(k)) r.limit(k, k === "quantity" ? 1 : 0);
  r.limit("refundCents", 0);
  if (!r.object("policy")) return;
  choice(r, "policy.mode", [
    "fixed_per_item",
    "percentage_of_sale",
    "percentage_of_net_margin",
  ]);
  const mode = r.get("policy.mode");
  if (mode === "fixed_per_item") {
    r.text("policy.currency");
    validate(
      r,
      r.get("policy.amountCents"),
      "nonnegative policy cents",
      numberIn(0),
    );
  } else if (mode !== unknown)
    validate(
      r,
      r.get("policy.basisPoints"),
      "basis points between 0 and 10000",
      numberIn(0, 10000),
    );
}
export function dbml(r: Input) {
  for (const table of list(r, 0) ?? [])
    validate(r, table.literal("name"), "a table name", nonblank);
  if (arg(r, 1) !== absent)
    validate(r, arg(r, 1), "a positive prefix group minimum", numberIn(1));
}
export function marketplace(r: Input) {
  validate(
    r,
    arg(r, 0),
    "an idempotency key of 1–200 characters",
    (v) => typeof v === "string" && !!v.trim() && v.trim().length <= 200,
  );
}
export function rapier(r: Input) {
  validate(
    r,
    arg(r, 0),
    "a nonnegative 32-bit byte count",
    numberIn(0, 0xffffffff),
  );
}
export function rendering(r: Input) {
  validate(
    r,
    r.get("minimumIntervalMs"),
    "minimumIntervalMs between 1 and 60000",
    numberIn(1, 60000, false),
  );
  if (r.get("clock") !== absent)
    r.methods("clock", "now", "schedule", "cancel");
}
export function reports(r: Input) {
  const headers = list(r, 0);
  for (const h of headers ?? [])
    validate(
      r,
      h.literal("$self"),
      "string CSV headers",
      (v) => typeof v === "string",
    );
  for (const row of list(r, 1) ?? []) {
    const cells = row.items?.("$self");
    if (!cells) {
      if (row.literal("$self") === unknown && !row.object("$self"))
        r.pending.add("CSV row");
      else r.errors.add("Supply CSV rows as arrays");
    } else if (headers && cells.length !== headers.length)
      r.warnings.add("Align CSV rows with the header count");
  }
}
export function svgParts(r: Input) {
  validate(r, arg(r, 0), "SVG markup", nonblank);
  const markup = arg(r, 0);
  if (typeof markup === "string" && !/<svg(?:\s|\/?>)/i.test(markup))
    r.warnings.add("Confirm this fragment has an SVG root before rendering");
}
export function theme(r: Input) {
  if (r.api === "resolveTheme") {
    validate(
      r,
      arg(r, 0),
      "light, dark or system",
      (v) => typeof v === "string" && ["light", "dark", "system"].includes(v),
    );
    validate(
      r,
      arg(r, 1),
      "a system dark-mode boolean",
      (v) => typeof v === "boolean",
    );
  } else if (r.object("$self")) {
    for (const name of [
      "matchMedia",
      "addEventListener",
      "removeEventListener",
    ])
      r.callback(name);
    r.object("document.documentElement.dataset");
    r.object("document.documentElement.style");
  }
}
export function vue(r: Input) {
  for (const k of ["pageSize", "total"]) {
    if (k === "pageSize" && r.get(k) === absent) continue;
    if (r.call.objectLiteral?.(k) || r.call.callback?.(k) === true)
      r.pending.add("reactive " + k);
    else
      validate(
        r,
        r.get(k),
        k + " as an integer of at least " + (k === "pageSize" ? 1 : 0),
        numberIn(k === "pageSize" ? 1 : 0),
      );
  }
  r.limit("initialPage", 0);
}
export function vulnerabilityReport(r: Input) {
  for (const k of ["generatedAt", "source.assessedAt"]) {
    const v = r.get(k);
    if (k === "source.assessedAt" && v === null) continue;
    validate(
      r,
      v,
      "a timestamp for " + k,
      (v) =>
        typeof v === "string" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
          v,
        ) &&
        Number.isFinite(Date.parse(v)),
    );
  }
  if (r.get("source.reference") !== null) r.text("source.reference");
  const seen = new Set<string>();
  for (const item of list(r, 0, "issues") ?? []) {
    const id = item.literal("id");
    validate(
      r,
      id,
      "distinct issue IDs",
      (v) => nonblank(v) && !seen.has(String(v)),
    );
    if (typeof id === "string") seen.add(id);
    validate(
      r,
      item.literal("determination"),
      "a report determination",
      (v) =>
        typeof v === "string" &&
        ["real", "false_positive", "informational"].includes(v),
    );
  }
}
