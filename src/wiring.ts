import {
  hasProviderChecks,
  actionMethods,
  inspectAction,
} from "./agentExecution.js";
import { authMethods, inspectAuth } from "./auth.js";
import { inspectDeclared } from "./declaredOptions.js";
import { inspectCensus } from "./censusChecks.js";
import { integrationMethods, integrationArguments } from "./packageChecks.js";
import { inspectIntegration } from "./integrations.js";
import { inspectAdapter } from "./adapterChecks.js";
import { inspectTooling } from "./tooling.js";
import { inspectAlerts } from "./syncAlerts.js";
import { inspectWebPush } from "./webPush.js";
import { inspectIntake } from "./dispatchIntake.js";
import { inspectCheckpoint } from "./checkpoints.js";
import { inspectLinked } from "./linked.js";
import { inspectEmail } from "./email.js";
import { inspectNetwork } from "./network.js";
import {
  paymentArguments,
  paymentMethods,
  inspectPayments,
} from "./payments.js";
import { protocolArguments, webRegistries } from "./protocol.js";
import { controlArguments, inspectControl } from "./control.js";
import { inspectEgress } from "./egress.js";
import { inspectSecrets } from "./secrets.js";
import { reviewApis } from "./reviewApis.js";
import { exchangeValues, inspectExchange } from "./exchange.js";
import { agentApis, inspectAgent } from "./agent.js";
import { observations } from "./observability.js";
import { realtimeFormat, inspectVoiceMethod, voiceMethods } from "./voice.js";
import {
  standaloneSlots,
  selfRules,
  factoryKey,
  type SelfRule,
} from "./self.js";
import {
  type Method,
  type Conflict,
  bindings,
  builtIns,
  inspectBinding,
  inspectSelf,
} from "./bindings.js";
import { locate, providerOwnsSource, type Entry } from "./discover.js";
import { dirname } from "node:path";
import type { Check, RunOptions } from "./index.js";
import {
  visitCalls,
  scanCalls,
  unknown,
  absent,
  type Reference,
} from "./source.js";

const identifier = /^[A-Za-z_$][A-Za-z_$0-9]{0,79}$/;
function owned(name: string, from: string) {
  return (
    from === name ||
    (from.startsWith(name + "/") &&
      from.length <= 256 &&
      from
        .slice(name.length + 1)
        .split("/")
        .every((part) => /^[a-z0-9_-][a-z0-9_.-]*$/i.test(part)))
  );
}
type Rule = {
  host: string;
  slot: string;
  key: string;
  contract: string;
  required?: boolean;
  method?: Method;
  conflict?: Conflict;
};
type Implementation = { pkg: string; contract: string; value: boolean };
export function isValue(impl: NonNullable<SelfRule["implementation"]>) {
  return (
    impl.wiring?.code.trim() === impl.factory &&
    impl.wiring.imports.some(
      (i) =>
        !i.typeOnly && i.from === impl.from && i.names.includes(impl.factory),
    )
  );
}
const keyOf = (ref: Reference) => factoryKey(ref.from, ref.name);

// Turn recipe holes into synthetic calls, then use the same lexical binding
// rules for the recipe and the application. Never compile or run either one.
function recipes(entry: Entry) {
  const host = entry.info.name,
    manifest = entry.manifest;
  const rules = new Map<string, Map<string, Rule>>();
  if (!manifest?.slots) return rules;
  const slots = Object.entries(manifest.slots)
    .filter(
      ([name, s]) => identifier.test(name) && identifier.test(s.configPath),
    )
    .slice(0, 64);
  if (!slots.length) return rules;
  for (const recipe of manifest.wiring.slice(0, 32)) {
    const snippet = recipe.server;
    if (
      !snippet ||
      snippet.code.length > 65536 ||
      !snippet.code.includes("${slot.")
    )
      continue;
    const imports = snippet.imports
      .filter((i) => !i.typeOnly && owned(host, i.from))
      .flatMap((i) =>
        i.names
          .filter((n) => identifier.test(n))
          .map(
            (n) => "import {" + n + "} from " + JSON.stringify(i.from) + ";",
          ),
      )
      .slice(0, 128);
    if (!imports.length) continue;
    // A settings placeholder in a recipe is not a spread in the user's code.
    const template = snippet.code
      .replace(/\.\.\.\$\{settings\}/g, "__settings:undefined")
      .replace(/\$\{slot\.([\w$]+)\}/g, "__slots.$1()")
      .replace(/\$\{settings(?:\.[\w$]+)*\}/g, "undefined")
      .trim();
    try {
      visitCalls(
        "recipe.ts",
        imports.join("\n") +
          '\nimport * as __slots from "doctor:slots";\n' +
          (template.startsWith(".") ? "app" : "") +
          template,
        (call) => {
          if (!owned(host, call.from) || !identifier.test(call.name)) return;
          for (const [slot, spec] of slots) {
            // Some recipes bind a standalone slot before passing it by name.
            const keys =
              spec.configPath === "$self" ? ["$self", slot] : [spec.configPath];
            const key = keys.find((k) =>
              call
                .factories(k)
                .some(
                  (item) =>
                    typeof item !== "symbol" &&
                    item.from === "doctor:slots" &&
                    item.name === slot,
                ),
            );
            if (!key) continue;
            const id = keyOf(call),
              map = rules.get(id) ?? new Map<string, Rule>();
            map.set(slot, {
              host,
              slot,
              key,
              contract: spec.contract,
            });
            rules.set(id, map);
          }
        },
      );
    } catch {
      /* Templates can be fragments. Unsupported syntax gives no evidence. */
    }
  }
  return rules;
}

export function wiring(
  all: Entry[],
  selected: Entry[],
  options: RunOptions,
  active = new Set<string>(),
  environment = new Set(options.envKeys ?? Object.keys(process.env)),
) {
  const production =
    options.production ?? process.env.NODE_ENV === "production";
  const helpers = new Map<string, { pkg: string; rule: SelfRule }[]>();
  const pcmRates = new Map<string, number[]>();
  const directSlots = new Map<string, SelfRule>();
  const configured: ReturnType<typeof bindings> = new Map();
  const hosts = new Map<string, Map<string, Rule>>();
  const methods = new Set<string>(),
    valuesToScan = new Set<string>();
  const factories = new Map<string, Implementation[]>();
  const focus = new Set(selected.map((e) => e.info.name));
  const standalone = new Set<string>();
  const compatible = new Map<
    string,
    { pkg: string; slot: string; rule: SelfRule }[]
  >();
  const consumers = selected
    .filter((e) => !providerOwnsSource(e))
    .flatMap((e) =>
      standaloneSlots(e).map((s) => ({ ...s, pkg: e.info.name })),
    );

  const participants = new Set<string>();
  const reviews = observations(production, environment);
  const reviewed = new Set<string>(),
    argumentValues = new Set<string>();
  for (const entry of selected) {
    const pkg = entry.info.name;
    if (
      !entry.manifest ||
      (providerOwnsSource(entry) &&
        !hasProviderChecks(pkg, entry.info.version) &&
        pkg !== "@absolutejs/compliance") ||
      !reviewApis(pkg).length
    )
      continue;
    reviewed.add(pkg);
    for (const name of actionMethods(pkg)) methods.add(name.split(".")[1]!);
    for (const name of authMethods(pkg)) methods.add(name.split(".")[1]!);
    if (pkg === "@absolutejs/voice")
      for (const qualified of voiceMethods)
        methods.add(qualified.split(".")[1]!);
    if (pkg === "@absolutejs/secrets")
      for (const method of ["request", "put", "review"]) methods.add(method);
    for (const method of paymentMethods(pkg)) methods.add(method);
    for (const method of integrationMethods(pkg)) methods.add(method);
    for (const id of exchangeValues(pkg)) {
      valuesToScan.add(id);
      argumentValues.add(id);
    }
    if (
      agentApis(pkg).some(([, names]) => names.includes("createAgentRuntime"))
    )
      methods.add("start");
    if (
      agentApis(pkg).some(([, names]) => names.includes("createAgentSandbox"))
    )
      methods.add("execute");
    participants.add(pkg);
    if (
      agentApis(pkg).some(([, names]) =>
        names.some((n) => webRegistries.includes(n)),
      )
    ) {
      methods.add("register");
      methods.add("registerAll");
    }
    if (pkg === "@absolutejs/metrics") methods.add("register");
  }
  for (const entry of all) {
    const pkg = entry.info.name;
    if (!entry.manifest) continue;
    const self = selfRules(entry);
    for (const [id, rule] of self)
      if (rule.contract === "voice/realtime" && rule.pcmRates.length)
        pcmRates.set(id, rule.pcmRates);
    const exportsByValue = new Set(
      entry.manifest.implements
        ?.filter(isValue)
        .map((i) => factoryKey(i.from, i.factory)),
    );
    for (const impl of [
      ...self.values(),
      ...(entry.manifest.implements ?? []),
      ...builtIns(entry),
    ]) {
      if (!owned(pkg, impl.from) || !identifier.test(impl.factory)) continue;
      const id = keyOf({ from: impl.from, name: impl.factory });
      const value = exportsByValue.has(id);
      if (value && focus.has(pkg) && !providerOwnsSource(entry))
        valuesToScan.add(id);
      const list = factories.get(id) ?? [];
      if (!list.some((x) => x.contract === impl.contract))
        list.push({ pkg, contract: impl.contract, value });
      factories.set(id, list);
      if (focus.has(pkg) && !providerOwnsSource(entry)) {
        standalone.add(pkg);
        participants.add(pkg);
      }
    }
    if (!providerOwnsSource(entry))
      for (const [id, rule] of self) {
        if (rule.slot) continue;
        const matches = consumers.filter(
          (s) => s.pkg !== pkg && s.contract === rule.contract,
        );
        if (!matches.length) continue;
        compatible.set(
          id,
          matches.map((s) => ({ ...s, rule })),
        );
        participants.add(pkg);
        for (const match of matches) participants.add(match.pkg);
      }
    // Dedicated providers such as Queue already inspect the host's calls.
    if (!focus.has(pkg) || providerOwnsSource(entry)) continue;
    for (const [id, rule] of self) {
      directSlots.set(id, rule);
      for (const name of rule.peerHelpers) {
        const key = factoryKey(rule.from, name);
        const matches = helpers.get(key) ?? [];
        matches.push({ pkg, rule });
        helpers.set(key, matches);
      }
    }
    for (const [id, rules] of recipes(entry)) {
      hosts.set(id, rules);
      participants.add(pkg);
    }
    for (const [id, binding] of bindings(entry)) {
      configured.set(id, binding);
      participants.add(pkg);
      const rules = hosts.get(id) ?? new Map<string, Rule>();
      for (const [name, method] of binding.methods) {
        const slot = method.slot;
        methods.add(name);
        hosts.set(
          JSON.stringify([id, name]),
          new Map([
            [
              slot,
              {
                host: pkg,
                key: name,
                slot,
                method,
                required: true,
                contract: entry.manifest.slots![slot]!.contract,
              },
            ],
          ]),
        );
      }
      for (const [slot, spec] of Object.entries(
        entry.manifest.slots ?? {},
      ).slice(0, 64)) {
        const opt = binding.optional.get(slot);
        const input = binding.inputs.get(slot) ?? opt?.key;
        if (input) {
          rules.set(slot, {
            host: pkg,
            slot,
            key: input,
            contract: spec.contract,
            required: !opt,
            conflict: opt?.conflict,
          });
          continue;
        }
        if (
          !identifier.test(slot) ||
          !identifier.test(spec.configPath) ||
          spec.configPath === "$self"
        )
          continue;
        rules.set(slot, {
          host: pkg,
          slot,
          key: spec.configPath,
          contract: spec.contract,
          required: spec.required,
        });
      }
      hosts.set(id, rules);
    }
  }
  const guarded = selected.filter(({ info: { name, version } }) => {
    const min =
      name === "@absolutejs/ai"
        ? "0.13.0"
        : name === "@absolutejs/rag"
          ? "0.33.0"
          : /^@absolutejs\/voice(?:-|$)/.test(name)
            ? "0.1.0"
            : undefined;
    return min && version && Bun.semver.satisfies(version, ">=" + min);
  });
  const spend = "@absolutejs/billing/spend";
  if (guarded.length) participants.add(spend);
  let gatewayRun = false,
    embeddingRun = false,
    rerankRun = false;
  if (
    (focus.has("@absolutejs/ai") || focus.has("@absolutejs/rag")) &&
    all.some((e) => e.info.name === "@absolutejs/ai-gateway")
  ) {
    participants.add("@absolutejs/ai-gateway");
    methods.add("run");
  }
  let policy = false;
  if (!participants.size) return [];
  const versions = new Map(all.map((e) => [e.info.name, e.info.version]));
  const directories = new Map(all.map((e) => [e.info.name, e.directory]));
  const resolutions = new Map<string, boolean>();
  function sameInstallation(file: string, name: string) {
    const dir = dirname(file),
      key = dir + "\0" + name;
    let match = resolutions.get(key);
    if (match === undefined) {
      try {
        match = locate(dir, name)?.directory === directories.get(name);
      } catch {
        match = false;
      }
      resolutions.set(key, match);
    }
    return match;
  }
  const checks: Check[] = [];
  const runtime = "@absolutejs/agent-runtime",
    execution = "@absolutejs/execution",
    facade = "@absolutejs/agent";
  const owner = [execution, facade, runtime].find((name) => focus.has(name));
  if (
    owner &&
    directories.has(execution) &&
    (directories.has(facade) || directories.has(runtime))
  ) {
    const copies = new Set<string>();
    const direct = directories.get(runtime);
    if (direct) copies.add(direct);
    for (const parent of [execution, facade]) {
      const directory = directories.get(parent);
      if (!directory) continue;
      try {
        const resolved = locate(directory, runtime)?.directory;
        if (resolved) copies.add(resolved);
      } catch {
        /* Missing or unreadable dependencies have separate installation diagnostics. */
      }
    }
    if (copies.size > 1)
      checks.push({
        id: owner + "/source/runtime-identity",
        package: owner,
        label: "Shared Agent Runtime",
        status: "fail",
        detail:
          "Resolve Agent and Execution to one @absolutejs/agent-runtime installation so deferral and cancellation errors retain their identity.",
      });
  }
  const observed = new Set<string>();
  const result = scanCalls(
    options.root ?? process.cwd(),
    (code) => {
      for (const name of participants) if (code.includes(name)) return true;
      return false;
    },
    (call, loc) => {
      if (
        call.from === spend &&
        ["withZeroCostSpend", "withSpendRun"].includes(call.name) &&
        !call.outsideProduction &&
        sameInstallation(call.importFile ?? loc.file, "@absolutejs/billing")
      )
        policy = true;
      if (
        call.from === "@absolutejs/ai-gateway" &&
        [
          "createAIGateway",
          "createEmbeddingGateway",
          "createRerankGateway",
        ].includes(call.name) &&
        call.method === "run" &&
        !call.outsideProduction &&
        sameInstallation(call.importFile ?? loc.file, call.from)
      ) {
        if (call.name === "createAIGateway") gatewayRun = true;
        else if (call.name === "createEmbeddingGateway") embeddingRun = true;
        else rerankRun = true;
      }
      const api = call.method ?? call.name;
      const id = call.method
        ? JSON.stringify([keyOf(call), call.method])
        : keyOf(call);
      const source = { file: loc.path, line: loc.line };
      let printerCheck: Check | undefined;
      const owner = call.from.split("/").slice(0, 2).join("/");
      if (
        reviewed.has(owner) &&
        sameInstallation(call.importFile ?? loc.file, owner)
      ) {
        let finding =
          inspectAuth(call, loc, owner, production, versions.get(owner)) ??
          inspectVoiceMethod(
            call,
            loc,
            owner,
            production,
            versions.get(owner),
          ) ??
          inspectCensus(call, loc, owner, production) ??
          inspectIntegration(call, loc, owner, production) ??
          inspectAdapter(call, loc, owner, production, versions.get(owner)) ??
          inspectTooling(call, loc, owner, production) ??
          inspectNetwork(call, loc, owner, production, versions.get(owner)) ??
          inspectEgress(call, loc, owner, production, versions.get(owner)) ??
          inspectSecrets(call, loc, owner, production, versions.get(owner)) ??
          reviews.inspect(call, loc, owner, versions.get(owner)) ??
          inspectPayments(call, loc, owner, production, versions.get(owner)) ??
          inspectWebPush(call, loc, owner, production, versions.get(owner)) ??
          inspectAlerts(call, loc, owner, production, versions.get(owner)) ??
          inspectIntake(call, loc, owner, production, versions.get(owner)) ??
          inspectCheckpoint(
            call,
            loc,
            owner,
            production,
            versions.get(owner),
          ) ??
          inspectLinked(call, loc, owner, production, versions.get(owner)) ??
          inspectEmail(call, loc, owner, production, versions.get(owner)) ??
          inspectAgent(call, loc, owner, production, versions.get(owner)) ??
          inspectControl(call, loc, owner, production, versions.get(owner)) ??
          inspectExchange(
            call,
            loc,
            owner,
            production,
            environment,
            versions.get(owner),
          );
        const action = inspectAction(
          call,
          loc,
          owner,
          production,
          versions.get(owner),
        );
        if (action) {
          if (!finding) finding = action;
          else if (finding.status === "ok" && action.status !== "ok") {
            finding.status = action.status;
            finding.detail = action.detail;
          } else if (action.status !== "ok") {
            finding.detail += ". " + action.detail;
            if (action.status === "fail") finding.status = "fail";
            else if (action.status === "warn" && finding.status === "skip")
              finding.status = "warn";
          }
        }
        // Preserve domain-specific findings. Add type contradictions even when
        // the package already has a host, slot or factory check for this call.
        const declaration = inspectDeclared(
          call,
          loc,
          owner,
          production,
          versions.get(owner),
        );
        if (declaration?.status === "fail") {
          if (finding) {
            if (finding.status === "ok") finding.detail = declaration.detail;
            else if (finding.status !== "fail")
              finding.detail = declaration.detail + ". " + finding.detail;
            finding.status = "fail";
          } else {
            checks.push(declaration);
            observed.add(owner);
            if (checks.length >= 96) return false;
          }
        }
        if (finding) {
          observed.add(owner);
          // A standalone printer already has a manifest factory finding. Keep
          // its peer activation and settings, merging the pinned source check.
          if (
            action &&
            directSlots.get(id)?.contract === "commerce/barcode-printer" &&
            !compatible.has(id)
          )
            printerCheck = finding;
          else checks.push(finding);
          if (checks.length >= 96) return false;
        }
      }
      for (const { pkg, rule } of helpers.get(id) ?? []) {
        if (sameInstallation(call.importFile ?? loc.file, pkg))
          for (const peer of rule.implementation?.requires?.peers ?? [])
            active.add(pkg + "/peer/" + peer.name);
      }
      const binding = configured.get(id);
      if (binding) {
        const pkg = binding.entry.info.name;
        if (!sameInstallation(call.importFile ?? loc.file, pkg)) return;
        observed.add(pkg);
        checks.push(
          ...inspectBinding(
            binding,
            call,
            loc,
            sameInstallation,
            active,
            production,
            (file, name) =>
              sameInstallation(file, name) ? versions.get(name) : undefined,
          ).slice(0, 96 - checks.length),
        );
        if (checks.length >= 96) return false;
      }
      const direct = factories.get(id)?.[0];
      const adapters = compatible.get(id);
      if (
        adapters &&
        direct &&
        sameInstallation(call.importFile ?? loc.file, direct.pkg)
      ) {
        observed.add(direct.pkg);
        active.add(direct.pkg + "/constructed");
        for (const { pkg, slot, rule } of adapters) {
          observed.add(pkg);
          const results = inspectSelf(
            pkg,
            { ...rule, slot },
            call,
            loc,
            active,
            production,
            direct.pkg,
            environment,
            versions.get(direct.pkg),
          );
          checks.push(...results.slice(0, 96 - checks.length));
          if (checks.length >= 96) return false;
        }
      } else if (
        direct &&
        standalone.has(direct.pkg) &&
        sameInstallation(call.importFile ?? loc.file, direct.pkg)
      ) {
        observed.add(direct.pkg);
        const self = directSlots.get(id);
        if (self) {
          const results = inspectSelf(
            direct.pkg,
            self,
            call,
            loc,
            active,
            production,
            direct.pkg,
            environment,
            versions.get(direct.pkg),
          );
          const primary = results[0];
          if (
            printerCheck &&
            primary &&
            primary.status !== "fail" &&
            (printerCheck.status === "fail" ||
              (primary.status === "ok" && printerCheck.status === "skip"))
          ) {
            primary.status = printerCheck.status;
            primary.detail = printerCheck.detail;
          }
          checks.push(...results.slice(0, 96 - checks.length));
        } else
          checks.push({
            id: direct.pkg + "/source/" + loc.id,
            package: direct.pkg,
            label: loc.label + " " + call.name,
            // A recipe that passes an export by reference does not establish
            // that the export is non-callable (for example, a metrics sink).
            status: direct.value && !call.asValue ? "skip" : "ok",
            detail: direct.value
              ? call.asValue
                ? "Exported adapter reference found. Runtime use unverified."
                : "The recipe passes this adapter directly. Standalone calls are unverified."
              : "Direct factory call found. Execution and host selection are unverified.",
            source: {
              ...source,
              kind: "factory",
              factory: call.name,
              from: call.from,
            },
          });
        if (checks.length >= 96) return false;
      }
      for (const rule of hosts.get(id)?.values() ?? []) {
        if (!sameInstallation(call.importFile ?? loc.file, rule.host)) continue;
        const optional = configured.get(id)?.optional.has(rule.slot);
        const explicit =
          !!rule.method ||
          optional ||
          configured.get(id)?.inputs.has(rule.slot);
        const v = explicit ? call.literal(rule.key) : unknown;
        const values = rule.method
          ? call.argumentAdapters!(rule.method.argument, rule.method.fields)
          : explicit
            ? [
                call.isArray?.(rule.key) || (v !== unknown && v !== absent)
                  ? absent
                  : call.factory(rule.key),
              ]
            : call.factories(rule.key);
        for (const [index, value] of values.entries()) {
          if (value === absent) {
            if (
              rule.required ||
              (optional &&
                (call.isArray?.(rule.key) || (v !== absent && v !== unknown)))
            ) {
              observed.add(rule.host);
              checks.push({
                id:
                  rule.host +
                  "/source/" +
                  loc.id +
                  "/" +
                  rule.slot +
                  "/default" +
                  (rule.method ? "/" + index : ""),
                package: rule.host,
                label: loc.label + " " + api + "." + rule.slot,
                source: {
                  ...source,
                  api,
                  kind: "slot",
                  slot: rule.slot,
                  contract: rule.contract,
                },
                status: explicit ? "fail" : "warn",
                detail: explicit
                  ? "Supply " +
                    (rule.method ? rule.slot : rule.key) +
                    " implementing " +
                    rule.contract +
                    "."
                  : "No explicit " +
                    rule.key +
                    ". Review the package default or supply " +
                    rule.contract +
                    ".",
              });
              if (checks.length >= 96) return false;
            }
            continue;
          }
          const ref = typeof value === "symbol" ? undefined : value;
          const impls = ref ? factories.get(keyOf(ref)) : undefined;
          const known =
            ref &&
            impls?.length &&
            sameInstallation(call.importFile ?? loc.file, rule.host) &&
            sameInstallation(ref.importFile ?? loc.file, impls[0]!.pkg)
              ? ref
              : undefined;
          const match = impls?.some((i) => i.contract === rule.contract);
          const conflict =
            rule.conflict &&
            call.literal(rule.conflict.path) === rule.conflict.equals &&
            known
              ? rule.conflict
              : undefined;
          const wrong =
            known &&
            match &&
            !impls?.some(
              (i) =>
                i.contract === rule.contract && i.value === !!known.asValue,
            );
          const format =
            known &&
            match &&
            !wrong &&
            rule.host === "@absolutejs/voice" &&
            rule.slot === "realtime"
              ? realtimeFormat(call, pcmRates.get(keyOf(known)) ?? [])
              : undefined;
          const status =
            conflict || wrong
              ? "fail"
              : !known
                ? "skip"
                : match
                  ? "ok"
                  : "fail";
          observed.add(rule.host);
          const name = known ? known.from + "." + known.name : "";
          checks.push({
            id: rule.host + "/source/" + loc.id + "/" + rule.slot + "/" + index,
            package: rule.host,
            label: loc.label + " " + api + "." + rule.slot,
            status: format?.status ?? status,
            detail:
              format?.detail ??
              (conflict
                ? "Omit " +
                  rule.key +
                  " when " +
                  conflict.path +
                  " is " +
                  conflict.equals +
                  "."
                : wrong
                  ? known?.asValue
                    ? "Call the adapter factory before passing its result."
                    : "Pass this exported adapter directly without calling it."
                  : !known
                    ? "Dynamic, custom or undocumented adapter. Verify " +
                      rule.contract +
                      " at runtime."
                    : match
                      ? name +
                        " declares " +
                        rule.contract +
                        ". Runtime use unverified."
                      : name +
                        " declares " +
                        impls!.map((i) => i.contract).join(", ") +
                        ". Expected " +
                        rule.contract +
                        "."),
            source: {
              ...source,
              kind: "slot",
              api,
              slot: rule.slot,
              contract: rule.contract,
              ...(known ? { from: known.from, factory: known.name } : {}),
            },
            ...(status === "fail" && !conflict && !wrong
              ? {
                  proposal: {
                    id: "review-adapter",
                    summary:
                      "Review this call and select an adapter implementing " +
                      rule.contract +
                      ".",
                  },
                }
              : {}),
          });
          if (checks.length >= 96) return false;
        }
      }
    },
    options.signal,
    {
      followImports: true,
      methods,
      values: valuesToScan,
      argumentValues,
      optionsArguments: new Map([
        ...controlArguments,
        ...paymentArguments,
        ...integrationArguments,
        ...protocolArguments,
        ...[...configured].map(([key, b]) => [key, b.optionsArgument] as const),
      ]),
    },
  );
  if (!result.truncated && !result.skipped) checks.push(...reviews.finish());
  for (const pkg of participants) {
    if (!focus.has(pkg)) continue;
    if (result.presetWarning && observed.has(pkg))
      checks.push({
        id: pkg + "/source/preset",
        package: pkg,
        label: "Inherited aliases",
        status: "warn",
        detail: result.presetWarning,
      });
    if (result.truncated || result.skipped)
      checks.push({
        id: pkg + "/source/partial",
        package: pkg,
        label: "Source coverage",
        status: "warn",
        detail: result.configIssues
          ? "Incomplete scan. Check tsconfig.json or jsconfig.json for invalid paths or unsupported extends. Check that inherited JSON presets are installed and exported."
          : "Incomplete scan. Some files could not be parsed or a scan limit was reached.",
      });
    else if (!observed.has(pkg) && options.packages?.length)
      checks.push({
        id: pkg + "/source/unknown",
        package: pkg,
        label: "Source coverage",
        status: "skip",
        detail: "No supported direct calls found. Usage remains unknown.",
      });
  }
  if (focus.has("@absolutejs/voice-lmnt"))
    checks.push({
      id: "@absolutejs/voice-lmnt/retired",
      package: "@absolutejs/voice-lmnt",
      status: "warn",
      label: "Retired voice provider",
      detail:
        "LMNT reports its hosted service has shut down. Migrate to a supported provider. The AI gateway denies voice sessions.",
    });
  for (const {
    info: { name },
  } of guarded) {
    const billing = versions.get("@absolutejs/billing");
    if (
      rerankRun &&
      name === "@absolutejs/rag" &&
      !Bun.semver.satisfies(versions.get(name) ?? "0.0.0", ">=0.34.0")
    )
      checks.push({
        id: name + "/rerank-adapter",
        package: name,
        label: "Reranking validation",
        status: "warn",
        detail:
          "Upgrade RAG to 0.34 for bounded vendor responses and strict reranking validation.",
      });
    if ((embeddingRun || rerankRun) && name === "@absolutejs/rag") {
      if (
        embeddingRun &&
        !Bun.semver.satisfies(versions.get(name) ?? "0.0.0", ">=0.33.1")
      )
        checks.push({
          id: name + "/embedding-adapter",
          package: name,
          label: "Gateway adapter identity",
          status: "fail",
          detail: "Upgrade RAG to 0.33.1 or newer for gateway adapter binding.",
        });
      if (!policy && billing && Bun.semver.satisfies(billing, ">=0.27.0")) {
        checks.push({
          id: name + (rerankRun ? "/rerank-scope" : "/embedding-scope"),
          package: name,
          label: "Retrieval spend scope",
          status: "warn",
          detail:
            "Each gateway covers only its own adapter. Keep other providers and extraction under separate admission.",
        });
        continue;
      }
    }
    if (
      !billing ||
      !Bun.semver.satisfies(billing, ">=0.27.0") ||
      (!policy && !(gatewayRun && name === "@absolutejs/ai"))
    )
      checks.push({
        id: name + "/spend",
        package: name,
        label: "Provider spend admission",
        status: "warn",
        detail:
          !billing || !Bun.semver.satisfies(billing, ">=0.27.0")
            ? "Install Billing 0.27 or newer directly and ensure providers resolve the same spend runtime."
            : "No server spend scope was identified. Wrap provider work through stream consumption or session close in withSpendRun. Allow zero cost only for trusted local or synthetic routes.",
      });
  }
  return checks;
}
