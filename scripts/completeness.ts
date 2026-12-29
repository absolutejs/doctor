import providerCases from "../tests/commerceProviderCases.json";
import { actionApis, actionMethods } from "../src/agentExecution.js";
import { authApis, authMethods } from "../src/auth.js";
import { alertApis } from "../src/syncAlerts.js";
import { voiceFactories } from "../src/voiceAdapters.js";
import { voiceMethods } from "../src/voice.js";
import { censusEvidence } from "./censusAudits.js";
import { clientMethodNames } from "../src/packageChecks.js";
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
  command?: string;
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
  exercise?: string;
  command?: string;
  imports?: string[];
  methods?: string[];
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
    const external = audit.exercise === "commerce-providers-runtime.mjs";
    if (
      external &&
      (!Object.hasOwn(providerCases, name) ||
        !/^https:\/\/github\.com\/absolutejs\/commerce-adapters\/blob\/[0-9a-f]{40}\//.test(
          audit.handler,
        ) ||
        audit.handler.split("/").slice(7).join("/") !==
          name.slice("commerce-".length) + "/diagnostics.ts" ||
        audit.functionName !== "provider")
    )
      throw Error("Invalid provider source " + audit.pin);
    for (const file of [
      audit.guide,
      "../tests/" + audit.test,
      ...(audit.exercise ? ["../tests/" + audit.exercise] : []),
      ...(external ? [] : ["../src/" + audit.handler]),
    ])
      if (!existsSync(join(docs, file)))
        throw Error("Missing evidence " + file);
    if (
      !audit.next &&
      (![audit.scope, audit.compatibility, audit.limits, audit.exercise].every(
        (s) => s?.trim(),
      ) ||
        (!audit.imports?.length &&
          !(audit.command === name && audit.imports?.length === 0)) ||
        !audit.methods)
    )
      throw Error("Incomplete sign-off " + audit.pin);
    if (external) {
      records.set(name, { ...audit, line: 0 });
      continue;
    }
    const code = readFileSync(join(docs, "../src", audit.handler), "utf8");
    const line =
      code
        .split("\n")
        .findIndex(
          (s) =>
            s.startsWith("export function " + audit.functionName + "(") ||
            s.startsWith("function " + audit.functionName + "(") ||
            (audit.handler === "voiceAdapters.ts" &&
              s.startsWith("  " + audit.functionName + "(")),
        ) + 1;
    if (!line) throw Error("Missing diagnostic function for " + audit.pin);
    records.set(name, { ...audit, line });
  }
  const exportsByName = new Map(inventory.map((item) => [item.pkg, item]));
  const sections = {
    "In progress": [] as string[],
    "Integration queue": [] as string[],
    "Offline contracts verified": [] as string[],
    "Remaining census": [] as string[],
    "Signed off": [] as string[],
  };
  for (const [name, row] of byName) {
    const record = records.get(name),
      snapshot = exportsByName.get(name);
    const stale =
      (record && record.pin !== name + "@" + row.version) ||
      (snapshot && snapshot.version !== row.version);
    const voice = record?.exercise === "voice-providers-consumer.mjs";
    const action =
      record?.exercise === "agent-execution-consumer.mjs" ||
      record?.exercise === "commerce-contracts-consumer.mjs" ||
      record?.exercise === "platform-consumer.mjs" ||
      record?.exercise === "exchange-extensions-consumer.mjs";
    const auth = record?.exercise === "auth-security-consumer.mjs";
    const provider = record?.exercise === "commerce-providers-runtime.mjs";
    const examples = provider
      ? Object.keys(providerCases[name as keyof typeof providerCases])
      : [];
    const registered: [string, string[]][] = provider
      ? [[row.name, [...new Set(examples.map((key) => key.split(".")[0]!))]]]
      : action
        ? actionApis(row.name)
        : auth
          ? authApis(row.name)
          : !voice
            ? integrationApis(row.name)
            : name === "voice"
              ? alertApis(row.name).map(([path, names]) => [
                  path,
                  names.filter((api) =>
                    [
                      "voice",
                      "managedBrowserVoice",
                      "createAcousticBargeInDetector",
                      "managedVoiceProviders",
                      "managedVoiceRouting",
                      "postgresVoiceProviderLedger",
                      "postgresVoiceRouteStore",
                    ].includes(api),
                  ),
                ])
              : voiceFactories
                  .filter(([path]) => path === name)
                  .map(([, api]) => [row.name, [api]]);
    const imports = registered
      .flatMap(([path, apis]) => apis.map((api) => path.slice(12) + "#" + api))
      .sort();
    const methods = provider
      ? examples.filter((key) => key.includes(".")).sort()
      : action
        ? actionMethods(row.name)
        : auth
          ? authMethods(row.name)
          : voice && name === "voice"
            ? voiceMethods
            : clientMethodNames(row.name);
    const changed =
      record &&
      !record.next &&
      (((provider || voice) && row.provider !== 1) ||
        ((voice || auth || action || provider) &&
          !censusEvidence(row)?.verified) ||
        record.command !== row.command ||
        JSON.stringify(imports) !== JSON.stringify(record.imports) ||
        JSON.stringify(methods) !== JSON.stringify(record.methods));
    const missing =
      record &&
      !record.next &&
      !provider &&
      registered.some(([, names]) =>
        names.some(
          (api) =>
            !row.source.includes(
              api === "GOOGLE_GMAIL_OAUTH_PROVIDER" ? api : api + "()",
            ),
        ),
      );
    const offline = !record && !snapshot ? censusEvidence(row) : undefined;
    const section = record
      ? !changed && !missing && !stale && !record.next
        ? "Signed off"
        : "In progress"
      : snapshot
        ? "Integration queue"
        : offline
          ? offline.verified
            ? "Offline contracts verified"
            : "In progress"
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
    if (offline)
      next = offline.verified
        ? offline.scope
        : "Recheck changed census pin, probes and contracts";
    if (changed) next = "Review changed imports or client methods";
    if (record && record.command !== row.command)
      next = "Review the installed CLI command";
    if (missing) next = "Restore missing source checks and review the scope";
    if (stale) next = "Reopen for " + row.version + " and refresh evidence";
    const evidenceLinks = record
      ? "[Guide](" +
        record.guide +
        ") · [" +
        (voice ? "Provider" : record.functionName) +
        "](" +
        (voice
          ? name === "voice"
            ? "https://github.com/absolutejs/voice/blob/f2f6ca1a1adb9a4165450505e7e55c14839c5432/diagnostics/diagnostics.ts"
            : "https://github.com/absolutejs/voice-adapters/blob/91892d71c163a05eb375abfd050a90b531bbd48f/" +
              name.slice(6) +
              "/diagnostics.ts"
          : provider
            ? record.handler
            : "../src/" + record.handler + "#L" + record.line) +
        ") · [Tests](../tests/" +
        record.test +
        ")" +
        (record.exercise
          ? " · [Fixture](../tests/" + record.exercise + ")"
          : "")
      : (offline?.links ?? "—");
    const mechanism = row.command
      ? "CLI"
      : row.provider
        ? "Provider"
        : row.source.length
          ? row.source.length +
            (row.source.length === 1 ? " source entry" : " source entries")
          : name === "recovery"
            ? "Report"
            : "Metadata";
    sections[section].push(
      "| " +
        [
          name,
          row.version,
          mechanism,
          methods.length ? methods.map((m) => "`" + m + "`").join(", ") : "—",
          evidenceLinks,
          next,
        ].join(" | ") +
        " |",
    );
  }
  const owned = rows.filter((r) => r.provider).map((r) => r.name.slice(12));
  const groups = [
    [
      "[Original integration inventory](integration-exports.json)",
      rows.filter((r) => exportsByName.has(r.name.slice(12))),
    ],
    [
      "[Voice host and adapters](voice-review.md)",
      rows.filter(
        (r) =>
          records.get(r.name.slice(12))?.exercise ===
          "voice-providers-consumer.mjs",
      ),
    ],
  ] as const;
  return [
    "# Diagnostic completeness",
    "",
    "See [package-owned releases](provider-releases.md) for the versions that ship each signed-off package’s provider. The counts below describe the original review pins.",
    "",
    "**" +
      owned.length +
      " of " +
      rows.length +
      " pinned packages export their own `./diagnostics` provider.** The other " +
      (rows.length - owned.length) +
      " have no provider export at these pins. Detailed offline reviews count checks implemented in either repository. See [coverage](coverage.md) for shared source checks and [Commerce providers](commerce-providers.md) for examples of both working together.",
    "",
    ...groups
      .filter(([, pins]) => pins.length)
      .map(
        ([title, pins]) =>
          "- " +
          title +
          " — " +
          pins.filter((r) => r.provider).length +
          " of " +
          pins.length +
          " ship providers",
      ),
    "",
    "- Signed-off pins without providers — " +
      [...records.entries()].filter(
        ([name, r]) =>
          !r.next &&
          !byName.get(name)?.provider &&
          r.pin === name + "@" + byName.get(name)?.version,
      ).length,
    "",
    "Packages with providers include " +
      owned.map((name) => "`" + name + "`").join(", ") +
      ".",
    "",
    "Start with [audits in progress](#in-progress). For deeper review of [verified contracts](#offline-contracts-verified), see the [scope and outstanding work](census-audit.md). The [review tracker](reviews.md) records baseline evidence. Sign-off here applies only to the documented offline scope.",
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
    "For detailed sign-off on each pin, inventory public entry points and options, trace package-specific checks, document intentional exclusions, exercise dependency compatibility and production behavior, and test valid, broken, dynamic and boundary inputs. Include fixes and runtime limits in the guide. Record the handler, test, scope, compatibility and limits in [completeness.json](completeness.json). Keep a concrete next task until those steps are done. Changed pins, CLI probes, registered imports or client methods reopen the audit. The client column lists registered method checks separately from the source probe.",
    "",
    "The [integration inventory](integration-exports.json) lists callable exports and constructors from pinned type declarations. Queue examples show exports without a registered integration check. Some are pure helpers. Inspect returned methods, wildcard paths and unresolved types manually. Source counts come from the [probe](coverage.md) and do not measure completeness.",
    "",
    ...Object.entries(sections).flatMap(([title, items]) => [
      "## " + title,
      "",
      "| Package | Pin | Existing evidence | Client methods | Audit links | Next task or signed scope |",
      "| --- | --- | --- | --- | --- | --- |",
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
