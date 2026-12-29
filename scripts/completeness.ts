import providerInventory from "../docs/provider-inventory.json";
import { contracts } from "../src/censusContracts.js";
import { visitCalls } from "../src/source.js";
import runtimeCases from "../tests/census-provider-cases.json";
import releases from "../docs/provider-releases.json";
import fixtures from "../tests/provider-cases.json";
import installations from "../tests/provider-installations.json";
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
  integrity?: string;
  peers?: number;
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
  releaseIntegrity?: string;
  deepGuide?: string;
};
type Batch = { code: string; production?: boolean; statuses: string[] };
type Fixture = Batch & { more?: Batch[] };
function deepMethods(name: string) {
  const item = providerInventory.find((item) => item.pkg === name);
  const fixture = (fixtures as Record<string, Fixture>)[name];
  if (!item || !fixture) throw Error("Missing detailed evidence for " + name);
  const batches = [fixture, ...(fixture.more ?? [])];
  if (
    !batches.some((b) => b.production) ||
    !["ok", "fail", "skip"].every((status) =>
      batches.some((b) => b.statuses.includes(status)),
    )
  )
    throw Error("Missing production or boundary cases for " + name);
  const methods = new Set<string>(
    Object.values(item.methods as Record<string, string[]>).flat(),
  );
  const checked = new Set<string>();
  for (const batch of batches) {
    visitCalls(
      "audit.ts",
      batch.code,
      (call) => {
        if (!call.method) return;
        const factory = call.from.slice(12) + "#" + call.name;
        const declared = (item.methods as Record<string, string[]>)[factory];
        if (!declared?.includes(call.method))
          throw Error(
            "Missing method on published factory " +
              factory +
              "." +
              call.method,
          );
        checked.add(call.name + "." + call.method);
      },
      { methods },
    );
  }
  return [...checked].sort();
}
function providerImports(name: string, exercise: string) {
  if (exercise === "census-runtime.mjs") {
    return runtimeCases
      .filter(([pkg]) => pkg === name)
      .map(([, api]) => name + "#" + api)
      .sort();
  }
  if (Object.hasOwn(installations, name)) return [];
  const fixture = (fixtures as Record<string, Fixture>)[name];
  if (!fixture) throw Error("Missing source fixture for " + name);
  const calls = new Set<string>();
  for (const { code } of [fixture, ...(fixture.more ?? [])]) {
    visitCalls("fixture.ts", code, (call) => {
      calls.add(call.from.slice(12) + "#" + call.name);
    });
  }
  return [...calls].sort();
}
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
    const census = audit.guide === "census-providers.md";
    if (census) {
      const release = releases[name as keyof typeof releases];
      const existing = release && !("repository" in release);
      const prefix = existing
        ? "https://github.com/absolutejs/" + name + "/blob/"
        : release && "repository" in release
          ? "https://github.com/absolutejs/" +
            release.repository +
            "/blob/" +
            release.commit +
            "/"
          : "";
      if (
        !release ||
        !prefix ||
        !audit.handler.startsWith(prefix) ||
        !(
          existing
            ? /^[0-9a-f]{40}\/src\/diagnostics\.ts$/
            : /^(?:[\w-]+\/)*diagnostics\.mjs$/
        ).test(audit.handler.slice(prefix.length)) ||
        audit.exercise !==
          (existing ? "census-runtime.mjs" : "provider-releases-consumer.mjs")
      )
        throw Error("Invalid census provider " + audit.pin);
    }
    if (
      audit.deepGuide &&
      (!census ||
        audit.deepGuide !== name + "-review.md" ||
        audit.test !== name + "-consumer.mjs")
    )
      throw Error("Invalid deep review links for " + name);
    const external =
      census || audit.exercise === "commerce-providers-runtime.mjs";
    if (
      external &&
      !census &&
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
      ...(audit.deepGuide ? [audit.deepGuide] : []),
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
          !(
            (audit.command === name ||
              (census &&
                ["manifest", "changelog", "isolated-jsc"].includes(name))) &&
            audit.imports?.length === 0
          )) ||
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
    const census = record?.guide === "census-providers.md";
    const imports = census
      ? providerImports(name, record.exercise!)
      : registered
          .flatMap(([path, apis]) =>
            apis.map((api) => path.slice(12) + "#" + api),
          )
          .sort();
    const methods = census
      ? record.deepGuide
        ? deepMethods(name)
        : []
      : provider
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
      ((census &&
        record.releaseIntegrity !==
          releases[name as keyof typeof releases]?.integrity) ||
        ((provider || voice) && row.provider !== 1) ||
        ((voice || auth || action || provider || census) &&
          !censusEvidence(row)?.verified) ||
        record.command !== row.command ||
        JSON.stringify(imports) !== JSON.stringify(record.imports) ||
        JSON.stringify(methods) !== JSON.stringify(record.methods));
    const missing =
      record &&
      !record.next &&
      !provider &&
      !census &&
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
        ? census && !record.deepGuide
          ? "Offline contracts verified"
          : "Signed off"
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
    if (section === "Offline contracts verified" && record)
      next = "Deep audit pending. Verified scope — " + record.scope;
    if (changed) next = "Review changed imports or client methods";
    if (record && record.command !== row.command)
      next = "Review the installed CLI command";
    if (missing) next = "Restore missing source checks and review the scope";
    if (stale) next = "Reopen for " + row.version + " and refresh evidence";
    const evidenceLinks = record
      ? "[Guide](" +
        (record.deepGuide ?? record.guide) +
        ") · [" +
        (voice ? "Provider" : record.functionName) +
        "](" +
        (voice
          ? name === "voice"
            ? "https://github.com/absolutejs/voice/blob/f2f6ca1a1adb9a4165450505e7e55c14839c5432/diagnostics/diagnostics.ts"
            : "https://github.com/absolutejs/voice-adapters/blob/91892d71c163a05eb375abfd050a90b531bbd48f/" +
              name.slice(6) +
              "/diagnostics.ts"
          : provider || census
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
  const optionPackages = new Set(contracts.map(([path]) => path.split("/")[0]));
  const queue = [...records]
    .filter(
      ([name, r]) =>
        r.guide === "census-providers.md" && optionPackages.has(name),
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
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
    "**" +
      sections["Signed off"].length +
      " of " +
      rows.length +
      " packages have a detailed offline review.** The [provider release index](provider-releases.md) lists verified npm versions, package by package. Use those versions to install the checks.",
    "",
    "## Deep audit queue",
    "",
    "These " +
      queue.length +
      " packages started with option checks. A provider release verifies distribution. The offline contract tier verifies the listed probes. Detailed sign-off requires the evidence below. The other census providers remain at contract level until separately reviewed.",
    "",
    "After building Doctor, run `bun tests/deep-audits.mjs autoscaler` to verify a completed package or omit the package name to replay all completed entries in order. This runs the provider probes and an installed runtime consumer against the same integrity-checked archive.",
    "",
    "The [runtime fix index](runtime-fixes.json) records separate bug-fix publications, including versions superseded by a later provider. Run `bun tests/deep-audits.mjs --runtime-fixes` to replay installed runtime tests against those exact SHA-512 pins. Append a package name to replay every recorded fix for that package, including entries in `previous`. Each tag records the value at publication.",
    "",
    "| # | Package | Provider shipped | Audit status |",
    "| --- | --- | --- | --- |",
    ...queue.map(([name, r], i) => {
      const signed = sections["Signed off"].some((line) =>
        line.startsWith("| " + name + " |"),
      );
      return (
        "| **" +
        (i + 1) +
        "** | `" +
        name +
        "` | " +
        releases[name as keyof typeof releases].version +
        " | " +
        (signed
          ? "[Deep audit completed](" + r.deepGuide + ")"
          : sections["In progress"].some((line) =>
                line.startsWith("| " + name + " |"),
              )
            ? "Recheck evidence"
            : "Contract verified") +
        " |"
      );
    }),
    "",
    "## Original review pins",
    "",
    "At the original pins, " +
      owned.length +
      " packages exported `./diagnostics`. The other " +
      (rows.length - owned.length) +
      " relied on Doctor for their checks. The tables below preserve those versions so that the [original coverage](coverage.md) remains reproducible.",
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
    "- Packages reviewed at a pin predating its provider — " +
      [...records.entries()].filter(
        ([name, r]) =>
          !r.next &&
          !byName.get(name)?.provider &&
          r.pin === name + "@" + byName.get(name)?.version,
      ).length,
    "",
    "Packages with providers at their original pins include " +
      owned.map((name) => "`" + name + "`").join(", ") +
      ".",
    "",
    "## Review status",
    "",
    "See the [package-specific audit](census-providers.md) for reviewed calls and limits and the [original census](census-audit.md) for baseline checks. The [review tracker](reviews.md) records baseline evidence. Sign-off here applies only to the documented offline scope.",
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
