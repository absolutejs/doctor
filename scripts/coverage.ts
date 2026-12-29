import { hasProviderChecks } from "../src/agentExecution.js";
import { completeness, renderCompleteness } from "./completeness";
import { renderReviews, tracker } from "./reviews";
import { reviewApis } from "../src/reviewApis.js";
import { exchangeValues } from "../src/exchange.js";
import { selfRules, standaloneSlots } from "../src/self";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discover, providerOwnsSource, type Entry } from "../src/discover";
import { diagnose } from "../src/index";
import { builtIns, bindings } from "../src/bindings";
import { wiring, isValue } from "../src/wiring";
import { valid } from "semver";

const docs = join(import.meta.dir, "../docs");
type Pins = Record<string, { version: string; integrity?: string }>;
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const encode = (x: unknown) => JSON.stringify(x, null, 2) + "\n";

// Exercise the real scanner on inert fixtures. A recognized slot produces a
// source finding even though the argument is deliberately unresolved.
function probe(root: string, all: Entry[], entry: Entry) {
  const { info, manifest } = entry;
  if (
    !manifest ||
    (providerOwnsSource(entry) && !hasProviderChecks(info.name, info.version))
  )
    return [];
  const imports = new Map<string, [string, string]>();
  const add = (from: string, name: string) => {
    if (
      (from === info.name || from.startsWith(info.name + "/")) &&
      /^[a-zA-Z_$][\w$]*$/.test(name)
    )
      imports.set(JSON.stringify([from, name]), [from, name]);
  };
  for (const [from, apis] of reviewApis(info.name))
    for (const api of apis) add(from, api);
  for (const recipe of manifest.wiring)
    for (const imp of recipe.server?.imports ?? [])
      if (!imp.typeOnly) for (const name of imp.names) add(imp.from, name);
  for (const impl of manifest.implements ?? []) add(impl.from, impl.factory);
  for (const impl of selfRules(entry).values()) add(impl.from, impl.factory);
  for (const impl of builtIns(entry)) add(impl.from, impl.factory);
  for (const id of bindings(entry).keys()) {
    const [from, name] = JSON.parse(id);
    add(from, name);
  }
  const contracts = new Set(standaloneSlots(entry).map((s) => s.contract));
  if (contracts.size)
    for (const other of all) {
      if (other === entry || providerOwnsSource(other)) continue;
      for (const [id, spec] of selfRules(other))
        if (!spec.slot && contracts.has(spec.contract))
          imports.set(id, [spec.from, spec.factory]);
    }
  if (!imports.size) return [];
  const keys = Object.entries(manifest.slots ?? {}).map(
    ([slot, s]) =>
      JSON.stringify(s.configPath === "$self" ? slot : s.configPath) +
      ":custom()",
  );
  const values = new Set(
    manifest.implements
      ?.filter(isValue)
      .map((i) => JSON.stringify([i.from, i.factory])),
  );
  for (const id of exchangeValues(info.name)) values.add(id);
  const rules = bindings(entry);
  const probes = [...imports.values()].map(
    ([from, name], i) =>
      "import {" +
      name +
      " as check" +
      i +
      "} from " +
      JSON.stringify(from) +
      ";" +
      (values.has(JSON.stringify([from, name]))
        ? "const reference" + i + "=check" + i + ";"
        : "check" +
          i +
          "(" +
          "undefined,".repeat(
            rules.get(JSON.stringify([from, name]))?.optionsArgument ?? 0,
          ) +
          "{" +
          keys.join(",") +
          "});" +
          [...(rules.get(JSON.stringify([from, name]))?.methods ?? [])]
            .map(
              ([method, spec]) =>
                "check" +
                i +
                "({})." +
                method +
                "(" +
                [
                  "undefined,".repeat(spec.argument),
                  spec.fields ? "{field:custom()}" : "custom()",
                ].join("") +
                ");",
            )
            .join("")),
  );
  // Exercise large facades in independent batches within the CLI scan budget.
  const checks: ReturnType<typeof wiring> = [];
  for (let offset = 0; offset < probes.length; offset += 40) {
    writeFileSync(
      join(root, "probe.ts"),
      probes.slice(offset, offset + 40).join("\n"),
    );
    checks.push(...wiring(all, [entry], { root, packages: [info.name] }));
  }
  if (checks.some((c) => c.id.endsWith("/source/partial")))
    throw Error("Incomplete probe: " + info.name);
  return [
    ...new Set(
      checks.flatMap(({ source: s }) =>
        s
          ? [
              s.kind === "slot"
                ? s.api + "." + s.slot
                : s.factory! +
                  (values.has(JSON.stringify([s.from, s.factory])) ? "" : "()"),
            ]
          : [],
      ),
    ),
  ].sort();
}

export function measure(root: string) {
  const all = discover(root),
    pins: Pins = json(join(root, "pins.json"));
  const checks = diagnose({ root, envKeys: [] }).checks;
  if (all.length !== Object.keys(pins).length)
    throw Error(
      "Undiscovered packages: " +
        Object.keys(pins).filter((n) => !all.some((e) => e.info.name === n)),
    );
  return all.map((entry) => {
    const { info, manifest: m } = entry;
    if (
      !m ||
      info.state !== "ready" ||
      pins[info.name]?.version !== info.version ||
      (info.provider && info.provider.state !== "ready")
    )
      throw Error("Review " + info.name);
    const ids = checks
      .filter((c) => c.package === info.name)
      .map((c) => c.id.slice(info.name.length + 1));
    const count = (part: string) =>
      ids.filter(
        (id) => id.startsWith(part + "/") || id.includes("/" + part + "/"),
      ).length;
    const prefix = info.name + "/cli/";
    const command = checks
      .find(
        (c) =>
          c.package === info.name &&
          c.id.startsWith(prefix) &&
          c.status === "ok",
      )
      ?.id.slice(prefix.length);
    const slots = Object.keys(m.slots ?? {}).sort();
    const values = m.implements?.filter(isValue).length ?? 0;
    return {
      name: info.name,
      version: info.version,
      integrity: pins[info.name]!.integrity,
      category: m.identity.category,
      contract: info.contract,
      bun: ids.includes("runtime/bun"),
      peers: count("peer"),
      env: count("env"),
      conditional:
        (m.requires?.env ?? []).filter((e) => e.when).length +
        (m.implements ?? []).reduce(
          (n, i) => n + (i.requires?.env ?? []).filter((e) => e.when).length,
          0,
        ),
      services: count("service"),
      slots,
      implementations: m.implements?.length ?? 0,
      ...(values ? { values } : {}),
      provider: info.provider?.contract ?? null,
      ...(command ? { command } : {}),
      source: probe(root, all, entry),
    };
  });
}
type Rows = ReturnType<typeof measure>;
export function render(rows: Rows) {
  const count = (fn: (r: Rows[number]) => unknown) => rows.filter(fn).length;
  const baseline = (r: Rows[number]) =>
    [
      r.command ? "CLI " + r.command : "",
      r.bun ? "Bun" : "",
      r.peers ? "peers " + r.peers : "",
      r.env ? "env " + r.env : "",
      r.conditional ? "conditional " + r.conditional : "",
      r.services ? "services " + r.services : "",
      r.slots.length ? "slots " + r.slots.length : "",
      r.implementations > (r.values ?? 0)
        ? "factories " + (r.implementations - (r.values ?? 0))
        : "",
      r.values ? "values " + r.values : "",
    ]
      .filter(Boolean)
      .join(", ") || "manifest";
  const safe = (text: string) => text.replace(/[^a-zA-Z0-9@._() /-]/g, "?");
  return [
    "# Doctor coverage by package",
    "",
    "For installable versions, use the [verified provider releases](provider-releases.md). For reviewed functions, see the [completeness tracker](completeness.md). This table preserves the original review pins.",
    "",
    "Generated by `bun scripts/coverage.ts`. See [package review status](reviews.md), [method and review queue](diagnostics.md) and [version pins and digests](coverage.json).",
    "",
    rows.length +
      " verified manifests. " +
      count((r) => r.provider) +
      " provider exports. " +
      count((r) => r.source.length) +
      " packages with observed shared source checks. " +
      count((r) => r.conditional) +
      " with conditional environment requirements.",
    "",
    "All names use the @absolutejs scope. Counts describe checks or declarations, never successful app configuration. Conditional entries can be skipped. Services are advisory. Source lists contain detected factory calls, exported adapter values and host slots. A dash means no shared source evidence in this probe. Providers are checked for presence only.",
    "",
    "| Package | Version | Metadata | Shared source probe | Provider |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map(
      (r) =>
        "| " +
        safe(r.name.slice(12)) +
        " | " +
        safe(r.version) +
        " | " +
        baseline(r) +
        " | " +
        (r.source.map(safe).join(", ") || "—") +
        " | " +
        (r.provider ? "v" + r.provider : "—") +
        " |",
    ),
    "",
  ].join("\n");
}

async function main() {
  const file = join(docs, "coverage.json"),
    table = join(docs, "coverage.md");
  const args = process.argv.slice(2),
    check = args[0] === "--check";
  if (check && args.length !== 1) throw Error("Check and update separately");
  const previous: Rows = json(file);
  const pins: Pins = Object.fromEntries(
    previous.map((r) => [
      r.name,
      { version: r.version, integrity: r.integrity },
    ]),
  );
  for (const arg of check ? [] : args) {
    const [_, name, version] =
      arg.match(/^(@absolutejs\/[a-z0-9][a-z0-9._-]*)@(.+)$/) ?? [];
    if (!name || !version || valid(version) !== version)
      throw Error("Expected @absolutejs/name@exact-version");
    if (pins[name]?.version !== version) pins[name] = { version };
  }
  const root = mkdtempSync(join(tmpdir(), "doctor-audit-"));
  try {
    const input = join(root, "input.json");
    writeFileSync(input, encode(pins));
    const fetch = Bun.spawn(
      ["python3", join(import.meta.dir, "archives.py"), root, input],
      { stdout: "inherit", stderr: "inherit" },
    );
    if (await fetch.exited) throw Error("Archive verification failed");
    const rows = measure(root);
    for (const [path, body] of [
      [file, encode(rows)],
      [table, render(rows)],
      [tracker, renderReviews(rows)],
      [completeness, renderCompleteness(rows)],
    ] as const) {
      if (check) {
        if (readFileSync(path, "utf8") !== body) throw Error("Stale: " + path);
      } else writeFileSync(path, body);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
if (import.meta.main) await main();
