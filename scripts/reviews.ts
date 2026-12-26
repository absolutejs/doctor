import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import decisions from "../docs/reviews.json";

type Package = {
  name: string;
  version: string;
  command?: string;
  category?: string;
  provider: number | null;
  source: string[];
};
type Decision = {
  packages: string[];
  guide?: string;
  test?: string;
  generic?: string;
  report?: boolean;
};
const docs = join(import.meta.dir, "../docs");
export const tracker = join(docs, "reviews.md");

export function renderReviews(rows: Package[], groups: Decision[] = decisions) {
  const index = new Map<string, Decision & { version: string }>();
  for (const group of groups) {
    if (
      !group.packages.length ||
      (!group.generic && !group.test && !group.guide) ||
      (group.report && !(group.guide && group.test))
    )
      throw Error("Review needs packages and evidence");
    for (const file of [group.guide, group.test && "../tests/" + group.test])
      if (file && !existsSync(join(docs, file))) throw Error("Missing " + file);
    for (const pin of group.packages) {
      const [name, version, extra] = pin.split("@");
      if (!name || !version || extra !== undefined || index.has(name))
        throw Error("Invalid or duplicate review " + pin);
      index.set(name, { ...group, version });
    }
  }

  const sections: Record<string, string[]> = {
    Partial: [],
    Pending: [],
    Reviewed: [],
    "Intentionally generic": [],
  };
  const tooling: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const name = row.name.replace(/^@absolutejs\//, "");
    if (seen.has(name)) throw Error("Duplicate package " + name);
    seen.add(name);
    const decision = index.get(name);
    const observed = row.provider || row.source.length || row.command;
    const mechanism = row.command
      ? "CLI"
      : decision?.report
        ? "Report"
        : row.provider
          ? "Provider v" + row.provider
          : row.source.length
            ? "Source (" + row.source.length + ")"
            : "Metadata";
    let status = observed ? "Partial" : "Pending";
    const notes: string[] = [];
    if (decision) {
      if (decision.guide) notes.push("[Guide](" + decision.guide + ")");
      if (decision.test) notes.push("[Test](../tests/" + decision.test + ")");
      if (decision.generic) notes.push(decision.generic);
      if (decision.version !== row.version) {
        status = "Partial";
        notes.push("Recheck after " + decision.version);
      } else if (decision.generic && !observed)
        status = "Intentionally generic";
      else if (!decision.generic && (!decision.test || !decision.guide))
        status = "Partial";
      else if (!decision.generic && (observed || decision.report))
        status = "Reviewed";
      else {
        status = "Partial";
        notes.push("Reconcile changed checks");
      }
    }
    if (
      row.category === "tooling" &&
      (status === "Partial" || status === "Pending")
    )
      tooling.push(name);
    sections[status]!.push(
      "| " +
        [name, row.version, mechanism, notes.join(" · ") || "—"].join(" | ") +
        " |",
    );
  }
  for (const name of index.keys())
    if (!seen.has(name)) throw Error("Unknown review package " + name);

  return [
    "# Doctor package reviews",
    "",
    "Generated from [review decisions](reviews.json) and the [coverage matrix](coverage.md). All " +
      rows.length +
      " packages use the @absolutejs scope.",
    "",
    ...Object.entries(sections).map(
      ([label, items]) =>
        "- [" +
        label +
        "](#" +
        label.toLowerCase().replaceAll(" ", "-") +
        ") — " +
        items.length,
    ),
    "",
    "## Resume here",
    "",
    tooling.length
      ? "Open tooling packages in alphabetical order — " +
        tooling.join(", ") +
        "."
      : sections.Partial!.length
        ? "Tooling reviews are up to date for these pins. Continue with [partial reviews](#partial), then [pending packages](#pending)."
        : sections.Pending!.length
          ? "No partial reviews remain. Continue with [pending packages](#pending)."
          : "All census packages have a baseline decision. Continue the [diagnostic completeness audit](completeness.md).",
    "",
    "Use the [review procedure](diagnostics.md#review-queue) to close a row. A version change reopens the decision. The version is the census pin, which may differ from the release used by a guide or test.",
    "",
    "- **Partial** means a source probe, provider export or prior decision exists. Confirm the package-specific checks and record missing evidence.",
    "- **Pending** means no decision or source/provider signal was recorded. Check for diagnostics outside the probe before adding one.",
    "- **Reviewed** means a guide and regression test cover a specific check. This records scope, not a fresh test run or complete API coverage.",
    "- **Intentionally generic** records why metadata checks suffice.",
    "",
    "Report checks use supplied runtime evidence outside the source probe. Source counts refer to detected calls, values and slots. Provider versions describe exported contracts. See the matrix for exact names and metadata requirements.",
    "",
    ...Object.entries(sections).flatMap(([label, items]) => [
      "## " + label,
      "",
      "| Package | Pin | Check path | Evidence or decision |",
      "| --- | --- | --- | --- |",
      ...items,
      "",
    ]),
  ].join("\n");
}

if (import.meta.main) {
  const body = renderReviews(
    JSON.parse(readFileSync(join(docs, "coverage.json"), "utf8")),
  );
  if (process.argv.includes("--check")) {
    if (readFileSync(tracker, "utf8") !== body) throw Error("Stale " + tracker);
  } else writeFileSync(tracker, body);
}
