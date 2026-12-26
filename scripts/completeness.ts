import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import inventory from "../docs/integration-exports.json";
import audits from "../docs/completeness.json";
import { integrationApis } from "../src/integrations.js";

const docs = join(import.meta.dir, "../docs");
export const completeness = join(docs, "completeness.md");
type Row = {
  name: string;
  version: string;
  source: string[];
  provider: number | null;
};
type Audit = {
  pin: string;
  next?: string;
  guide: string;
  test: string;
  handler: string;
  functionName: string;
  scope?: string;
  compatibility?: string;
  limits?: string;
};
export function renderCompleteness(rows: Row[], evidence: Audit[] = audits) {
  const byName = new Map(rows.map((r) => [r.name.slice(12), r]));
  if (byName.size !== rows.length) throw Error("Duplicate census package");
  const records = new Map<string, Audit & { line: number }>();
  for (const audit of evidence) {
    const [name, version, ...extra] = audit.pin.split("@");
    if (
      !name ||
      !version ||
      extra.length ||
      !byName.has(name) ||
      records.has(name)
    )
      throw Error("Invalid completeness record " + audit.pin);
    for (const file of [
      audit.guide,
      "../tests/" + audit.test,
      "../src/" + audit.handler,
    ])
      if (!existsSync(join(docs, file)))
        throw Error("Missing evidence " + file);
    if (
      !audit.next &&
      ![audit.scope, audit.compatibility, audit.limits].every((s) => s?.trim())
    )
      throw Error("Incomplete sign-off " + audit.pin);
    const code = readFileSync(join(docs, "../src", audit.handler), "utf8");
    const line =
      code
        .split("\n")
        .findIndex(
          (s) =>
            s.startsWith("export function " + audit.functionName + "(") ||
            s.startsWith("function " + audit.functionName + "("),
        ) + 1;
    if (!line) throw Error("Missing diagnostic function for " + audit.pin);
    records.set(name, { ...audit, line });
  }
  const exportsByName = new Map(inventory.map((item) => [item.pkg, item]));
  const sections = {
    "In progress": [] as string[],
    "Integration queue": [] as string[],
    "Remaining census": [] as string[],
    "Signed off": [] as string[],
  };
  for (const [name, row] of byName) {
    const record = records.get(name),
      snapshot = exportsByName.get(name);
    const stale =
      (record && record.pin !== name + "@" + row.version) ||
      (snapshot && snapshot.version !== row.version);
    const missing =
      record &&
      !record.next &&
      integrationApis(row.name).some(([, names]) =>
        names.some((api) => !row.source.includes(api + "()")),
      );
    const section = record
      ? !missing && !stale && !record.next
        ? "Signed off"
        : "In progress"
      : snapshot
        ? "Integration queue"
        : "Remaining census";
    let next =
      record?.next ??
      (record
        ? record.scope
        : "Inventory configuration, dependencies and host checks");
    if (snapshot && !stale) {
      const paths = new Map(integrationApis(row.name));
      const gaps = Object.entries(snapshot.apis).flatMap(([sub, names]) =>
        names.filter(
          (n: string) => !paths.get(row.name + sub.slice(1))?.includes(n),
        ),
      );
      const omissions = snapshot.unresolved.map((s) => "resolve " + s);
      if (!record)
        next =
          [
            ...omissions,
            ...gaps.slice(0, 3),
            ...(gaps.length > 3 ? ["and " + (gaps.length - 3) + " more"] : []),
          ].join(", ") || "Audit options and compatibility";
    }
    if (missing) next = "Restore missing source checks and review the scope";
    if (stale) next = "Reopen for " + row.version + " and refresh evidence";
    const evidenceLinks = record
      ? "[Guide](" +
        record.guide +
        ") · [" +
        record.functionName +
        "](../src/" +
        record.handler +
        "#L" +
        record.line +
        ") · [Tests](../tests/" +
        record.test +
        ")"
      : "—";
    const mechanism = row.provider
      ? "Provider"
      : row.source.length
        ? row.source.length +
          (row.source.length === 1 ? " source entry" : " source entries")
        : name === "recovery"
          ? "Report"
          : "Metadata";
    sections[section].push(
      "| " +
        [name, row.version, mechanism, evidenceLinks, next].join(" | ") +
        " |",
    );
  }
  return [
    "# Diagnostic completeness",
    "",
    "Start with the 21 packages that used only shared rules in Doctor 0.132, then the other 40 integrations, then the remaining census. The [review tracker](reviews.md) records existing evidence. This queue tracks depth separately.",
    "",
    ...Object.entries(sections).map(
      ([title, items]) =>
        "- [" +
        title +
        "](#" +
        title.toLowerCase().replaceAll(" ", "-") +
        ") — " +
        items.length,
    ),
    "",
    "## Completion criteria",
    "",
    "For each pin, inventory public entry points and options, trace package-specific checks, document intentional exclusions, exercise dependency compatibility and production behavior, and test valid, broken, dynamic and boundary inputs. Include fixes and runtime limits in the guide. Record the handler, test, scope, compatibility and limits in [completeness.json](completeness.json). Keep a concrete next task until those steps are done. Changed pins reopen the audit.",
    "",
    "The [integration inventory](integration-exports.json) lists callable exports and constructors from pinned type declarations. Queue examples show exports without a registered integration check. Some are pure helpers. Inspect returned methods, wildcard paths and unresolved types manually. Source counts come from the [probe](coverage.md) and do not measure completeness.",
    "",
    ...Object.entries(sections).flatMap(([title, items]) => [
      "## " + title,
      "",
      "| Package | Pin | Existing evidence | Audit links | Next task or signed scope |",
      "| --- | --- | --- | --- | --- |",
      ...items,
      "",
    ]),
  ].join("\n");
}
if (import.meta.main) {
  const body = renderCompleteness(
    JSON.parse(readFileSync(join(docs, "coverage.json"), "utf8")),
  );
  if (process.argv.includes("--check")) {
    if (readFileSync(completeness, "utf8") !== body)
      throw Error("Stale " + completeness);
  } else writeFileSync(completeness, body);
}
