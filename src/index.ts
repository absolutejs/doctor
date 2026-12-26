import { renown } from "./renown.js";
import { reviewSchedules } from "./schedules.js";
import { reviewApis } from "./reviewApis.js";
import { selfRules, factoryKey } from "./self.js";
import type { DriftPlan } from "./drift.js";
import { satisfies, valid, validRange } from "semver";
import {
  discover,
  locate,
  record,
  packageName,
  DoctorError,
  type Entry,
  type PackageInfo,
} from "./discover.js";
export { DoctorError, type PackageInfo } from "./discover.js";

import { runProvider, type Proposal } from "./provider.js";
export {
  defineDiagnostics,
  type DiagnosticsProvider,
  type Finding,
  type ProviderContext,
  type Proposal,
} from "./provider.js";
export type Check = {
  proposal?: Proposal;
  source?: {
    file: string;
    line: number;
    kind: "slot" | "factory";
    api?: string;
    slot?: string;
    contract?: string;
    from?: string;
    factory?: string;
  };
  adapter?: {
    contract: string;
    required: boolean;
    packages: string[];
    builtIn: boolean;
  };
  id: string;
  package: string;
  label: string;
  detail: string;
  status: "ok" | "warn" | "fail" | "skip";
};
import {
  transaction,
  validOperation,
  type Operation,
  type Repair,
} from "./repairs.js";
export {
  repairLocal,
  formatRepairs,
  type Operation,
  type Repair,
} from "./repairs.js";
export type Report = {
  repairs?: Repair[];
  schemaVersion: 1;
  packages: PackageInfo[];
  checks: Check[];
  exitCode: 0 | 1;
};
export type Options = {
  root?: string;
  packages?: readonly string[];
  /** Pass key names only. Values never enter a report. */
  envKeys?: Iterable<string>;
};

function selected({ root = process.cwd(), packages = [] }: Options) {
  const all = discover(root);
  const names = new Set(packages);
  for (const name of names)
    if (!packageName(name) || !all.some((e) => e.info.name === name))
      throw new DoctorError(
        "Unknown package selection. Run --list for participating packages.",
      );
  const adapters = new Map<string, Set<string>>();
  for (const e of all)
    for (const impl of e.manifest?.implements ?? []) {
      const candidates = adapters.get(impl.contract) ?? new Set<string>();
      candidates.add(e.info.name);
      adapters.set(impl.contract, candidates);
    }
  return {
    all,
    entries: names.size ? all.filter((e) => names.has(e.info.name)) : all,
    adapters,
    focused: names.size > 0,
  };
}
export function listPackages(options: Options = {}): PackageInfo[] {
  return selected(options).entries.map((e) => e.info);
}

type Scope = ReturnType<typeof selected>;
function inspect(
  entry: Entry,
  keys: Set<string>,
  scope: Scope,
  active?: Set<string>,
): Check[] {
  const checks: Check[] = [];
  const { info, metadata, manifest, directory } = entry;
  const add = (
    id: string,
    status: Check["status"],
    label: string,
    detail: string,
    extra: Pick<Check, "proposal" | "adapter"> = {},
  ) => {
    checks.push({
      id: info.name + "/" + id,
      package: info.name,
      status,
      label,
      detail,
      ...extra,
    });
  };
  if (info.state === "absent") return checks;
  if (!manifest) {
    if (info.state === "unsupported")
      add(
        "manifest",
        "warn",
        "Manifest",
        "Unsupported contract. Update Doctor to inspect this package.",
      );
    else
      add(
        "manifest",
        "fail",
        "Manifest",
        "Check package identity, contract and the exported ./manifest.json file.",
      );
    return checks;
  }
  add(
    "manifest",
    "ok",
    "Manifest",
    "Contract " + info.contract + " validated.",
  );
  if (info.name === "@absolutejs/renown") {
    const ready = renown(directory, metadata.bin);
    add(
      "cli/renown",
      ready ? "ok" : "fail",
      "Renown CLI",
      ready
        ? "Found the packaged Renown command."
        : "Reinstall Renown with its bin.renown file inside the package.",
    );
  }
  const engine = record(metadata.engines) ? metadata.engines.bun : undefined;
  if (typeof engine === "string") {
    const range = engine.length <= 160 ? validRange(engine) : null;
    const ok = !!range && satisfies(Bun.version, range);
    add(
      "runtime/bun",
      ok ? "ok" : "warn",
      "Bun runtime",
      range
        ? "Running " + Bun.version + ", expected " + range + "."
        : "Cannot verify the declared Bun range.",
      ok
        ? {}
        : {
            proposal: {
              id: "review-runtime",
              summary: "Review engines.bun and select a compatible runtime.",
            },
          },
    );
  }
  const seen = new Set<string>();
  let basePeers = new Map<string, string>();
  function requirementsFor(
    requirements: NonNullable<Entry["manifest"]>["requires"],
    prefix: string,
    self?: string,
  ) {
    if (prefix && !requirements) return;
    const peers = new Map<string, string>();
    for (const peer of requirements?.peers ?? []) {
      if (packageName(peer.name)) peers.set(peer.name, peer.range);
    }
    if (!prefix && record(metadata.peerDependencies)) {
      for (const [name, range] of Object.entries(metadata.peerDependencies)) {
        if (packageName(name) && typeof range === "string")
          peers.set(name, range);
      }
    }
    if (!prefix) basePeers = peers;
    for (const [name, range] of [...peers].sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    )) {
      const meta =
        !prefix && record(metadata.peerDependenciesMeta)
          ? metadata.peerDependenciesMeta[name]
          : undefined;
      const optional =
        record(meta) &&
        meta.optional === true &&
        !active?.has(info.name + "/peer/" + name);
      if (
        prefix &&
        basePeers.get(name) === range &&
        (self ||
          !(
            record(metadata.peerDependenciesMeta) &&
            record(metadata.peerDependenciesMeta[name]) &&
            metadata.peerDependenciesMeta[name].optional === true
          ))
      )
        continue;
      const peer = locate(directory, name);
      const version = peer?.metadata?.version;
      const id = prefix + "peer/" + name;
      const advice = {
        proposal: {
          id: "align-peer",
          summary: prefix
            ? "Check the peer dependency if you use this adapter."
            : "Review this peer dependency in the host package.json.",
        },
      };
      if (!peer) {
        add(
          id,
          optional ? "skip" : prefix ? "warn" : "fail",
          name,
          optional ? "Optional peer absent." : "Required peer absent.",
          optional ? {} : advice,
        );
        continue;
      }
      if (
        typeof version !== "string" ||
        !valid(version) ||
        peer.metadata?.name !== name
      ) {
        add(id, "warn", name, "Could not verify installed peer metadata.");
        continue;
      }
      if (range.length > 160 || !validRange(range)) {
        add(id, "warn", name, "Inspect the declared peer range manually.");
        continue;
      }
      const accepted = satisfies(version, range);
      add(
        id,
        accepted ? "ok" : optional || prefix ? "warn" : "fail",
        name,
        "Installed " +
          valid(version) +
          ", expected " +
          validRange(range) +
          "." +
          (accepted
            ? ""
            : optional
              ? " Check whether this optional integration is in use."
              : " Align the host dependency."),
        accepted ? {} : advice,
      );
    }
    for (const env of requirements?.env ?? []) {
      const id = prefix + "env/" + env.key;
      if (
        seen.has(id) ||
        (prefix &&
          manifest?.requires?.env?.some(
            (base) => base.key === env.key && !base.optional && !base.when,
          ))
      )
        continue;
      seen.add(id);
      const op = { kind: "env-example", key: env.key } as const;
      if (self && !active?.has(self + "/env/" + env.key))
        add(
          id,
          "skip",
          env.key,
          "Recipe key. Direct use of this environment key was not established.",
        );
      else if (env.when)
        add(
          id,
          "skip",
          env.key,
          "Conditional requirement. Active settings are unknown.",
        );
      else if (keys.has(env.key))
        add(id, "ok", env.key, "Environment key present.");
      else
        add(
          id,
          env.optional ? "skip" : "warn",
          env.key,
          env.optional
            ? "Optional key absent."
            : prefix
              ? "Key absent. Check whether this adapter is enabled."
              : "Check the environment for this deployment.",
          env.optional
            ? {}
            : {
                proposal: {
                  id: "configure-env",
                  summary:
                    "Set the key in the deployment environment if required.",
                  ...((!prefix ||
                    (scope.focused && manifest?.implements?.length === 1)) &&
                  validOperation(op)
                    ? { operation: op }
                    : {}),
                },
              },
        );
    }
    for (const service of requirements?.services ?? []) {
      if (
        packageName(service.id) &&
        !seen.has(prefix + "service/" + service.id)
      ) {
        seen.add(prefix + "service/" + service.id);
        add(
          prefix + "service/" + service.id,
          "skip",
          service.id,
          "Service declared. Connectivity was not tested.",
        );
      }
    }
  }
  requirementsFor(manifest.requires, "");
  const self = selfRules(entry);
  for (const [index, impl] of (manifest.implements ?? []).entries()) {
    const multiple = (manifest.implements?.length ?? 0) > 1;
    const qualifier = multiple ? "/" + index : "";
    const start = checks.length;
    requirementsFor(
      impl.requires,
      "adapter/" + impl.contract + qualifier + "/",
      self.has(factoryKey(impl.from, impl.factory))
        ? factoryKey(impl.from, impl.factory)
        : undefined,
    );
    if (multiple) {
      const label = /^[A-Za-z_$][A-Za-z0-9_$]{0,79}$/.test(impl.factory)
        ? impl.factory
        : "Implementation " + (index + 1);
      for (const check of checks.slice(start))
        check.detail = label + " — " + check.detail;
    }
  }
  for (const [slot, spec] of Object.entries(manifest.slots ?? {})) {
    if (!/^[a-zA-Z0-9_.-]{1,128}$/.test(slot)) continue;
    const matches = scope.adapters.get(spec.contract);
    const packages = [...(matches ?? [])].filter((name) => name !== info.name);
    const builtIn =
      matches?.has(info.name) ||
      spec.known?.some(
        (name) =>
          name.startsWith(info.name + "#") &&
          name.length > info.name.length + 1,
      ) ||
      false;
    const required = spec.required === true;
    const options = [...(builtIn ? ["built-in"] : []), ...packages];
    const missing = !options.length;
    add(
      "slot/" + slot,
      missing ? (required ? "warn" : "skip") : "ok",
      slot,
      spec.contract +
        (missing
          ? " has no declared direct adapter."
          : " candidates: " + options.join(", ") + ".") +
        " Runtime wiring was not inspected.",
      {
        adapter: { contract: spec.contract, packages, builtIn, required },
        ...(missing && required
          ? {
              proposal: {
                id: "configure-adapter",
                summary:
                  "Check for a custom implementation or add a compatible direct dependency.",
              },
            }
          : {}),
      },
    );
  }
  return checks;
}
function report(entries: Entry[], checks: Check[]): Report {
  return {
    schemaVersion: 1,
    packages: entries.map((e) => e.info),
    checks,
    exitCode: checks.some((c) => c.status === "fail") ? 1 : 0,
  };
}
function baseline(
  entry: Entry,
  keys: Set<string>,
  execute: boolean,
  scope: Scope,
  active?: Set<string>,
) {
  const checks = inspect(entry, keys, scope, active);
  const { name, provider } = entry.info;
  if (provider && (!execute || provider.state !== "ready")) {
    const skipped = provider.state === "ready";
    checks.push({
      package: name,
      id: name + "/provider",
      label: "Diagnostics provider",
      status: skipped ? "skip" : "fail",
      detail: skipped
        ? "Metadata only. Provider execution skipped."
        : provider.state === "unsupported"
          ? "Unsupported Doctor contract. Update Doctor."
          : "Check package identity and the ./diagnostics export.",
    });
  }
  return checks;
}
export function diagnose(options: Options = {}): Report {
  const scope = selected(options);
  const { entries } = scope;
  const keys = new Set(options.envKeys ?? Object.keys(process.env));
  return report(
    entries,
    entries.flatMap((entry) => baseline(entry, keys, false, scope)),
  );
}

export type RunOptions = Options & {
  /** Review production-sensitive calls. Defaults to NODE_ENV === "production". */
  production?: boolean;
  requireManagedSchedules?: boolean;
  /** Explicit, local runtime report for a single selected package. */
  evidence?: string;
  fix?: boolean;
  sandboxHost?:
    | { backend: "docker" | "gvisor" }
    | { backend: "microvm"; kernel: { path: string; sha256: string } };
  trackAliases?: boolean;
  dryRun?: boolean;
  localOperations?: readonly Operation[];
  metadataOnly?: boolean;
  build?: boolean;
  all?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
};
async function inspectProject(
  options: RunOptions = {},
  plan?: DriftPlan,
): Promise<Report> {
  if (
    options.build &&
    (options.metadataOnly ||
      options.all ||
      new Set(options.packages).size !== 1)
  )
    throw new DoctorError("Select one build-capable package explicitly.");

  if (options.metadataOnly) return diagnose(options);
  const scope = selected(options);
  const { entries } = scope;
  const keys = new Set(options.envKeys ?? Object.keys(process.env));
  if (options.build && !entries[0]?.info.provider?.build)
    throw new DoctorError(
      "Selected package does not declare build support. Run --list.",
    );
  const checks: Check[] = [];
  const active = new Set<string>();
  let source: Check[] = [];
  if (
    (scope.focused || options.all) &&
    !options.build &&
    !options.signal?.aborted &&
    entries.some(
      (e) =>
        (!e.providerPath || e.info.name === "@absolutejs/compliance") &&
        ((e.manifest && reviewApis(e.info.name).length > 0) ||
          e.manifest?.slots ||
          e.manifest?.implements?.length ||
          (e.manifest &&
            record(e.metadata.absolutejs) &&
            record(e.metadata.absolutejs.doctorWiring))),
    )
  ) {
    const { wiring } = await import("./wiring.js");
    source = wiring(scope.all, entries, options, active, keys);
  }
  for (const entry of entries) {
    checks.push(...baseline(entry, keys, true, scope, active));
    if (entry.providerPath)
      checks.push(
        ...(await runProvider(entry.info.name, entry.providerPath, options)),
      );
  }
  // A focused host can observe an external factory. Limit this to peer
  // and directly referenced recipe keys. Never run an unselected provider.
  for (const adapter of scope.all) {
    const name = adapter.info.name;
    if (!active.has(name + "/constructed") || entries.includes(adapter))
      continue;
    for (const check of inspect(adapter, keys, scope, active)) {
      if (
        !check.id.startsWith(name + "/peer/") &&
        !(
          check.id.startsWith(name + "/adapter/") &&
          check.id.includes("/env/") &&
          check.status !== "skip" &&
          active.has(name + "/observed/" + check.label)
        )
      )
        continue;
      const { proposal, ...safe } = check;
      checks.push(safe);
    }
  }
  checks.push(...source);
  if (options.evidence) {
    if (entries.length !== 1)
      throw new DoctorError("Select an installed package for evidence.");
    const { evidence } = await import("./evidence.js");
    checks.push(
      evidence(
        entries[0]!,
        options.root ?? process.cwd(),
        options.evidence,
        options.production,
      ),
    );
  }
  if (active.size) {
    for (const entry of entries) {
      const name = entry.info.name;
      for (const env of entry.manifest?.requires?.env ?? []) {
        const id = name + "/env/" + env.key;
        if (!env.when || !active.has(id)) continue;
        const check = checks.find((c) => c.id === id);
        if (!check) continue;
        const present = keys.has(env.key);
        check.status = present ? "ok" : env.optional ? "skip" : "warn";
        check.detail = present
          ? "Selected environment key present. Value unverified."
          : "Selected environment key absent. Check the deployment environment.";
      }
    }
  }
  if (
    entries.length &&
    (scope.focused || options.all) &&
    !options.build &&
    !options.signal?.aborted
  ) {
    const { drift } = await import("./drift.js");
    checks.push(
      ...drift(
        options,
        entries.map((e) => e.info.name),
        plan,
      ),
    );
  }
  if (options.requireManagedSchedules) {
    const queue = entries.find((e) => e.info.name === "@absolutejs/queue");
    if (!queue)
      throw new DoctorError(
        "Strict scheduling requires a direct Queue dependency.",
      );
    checks.push(
      ...reviewSchedules(
        options.root ?? process.cwd(),
        queue.info.version,
        options.signal,
      ),
    );
  }
  return report(entries, checks);
}
export { format, formatList, parseDoctorArgs } from "./command.js";

export async function runDiagnostics(
  options: RunOptions = {},
): Promise<Report> {
  if (
    options.requireManagedSchedules &&
    (options.sandboxHost ||
      options.metadataOnly ||
      options.build ||
      options.fix ||
      (!options.all && !options.packages?.includes("@absolutejs/queue")))
  )
    throw new DoctorError(
      "Use --require-managed-schedules with a read-only --queue or --all source scan.",
    );
  if (options.requireManagedSchedules)
    options = { ...options, production: true };
  if (
    options.evidence !== undefined &&
    (!options.evidence ||
      options.metadataOnly ||
      options.all ||
      options.build ||
      options.fix ||
      new Set(options.packages).size !== 1)
  )
    throw new DoctorError("Use evidence with one read-only package scan.");
  if (options.dryRun && !options.fix)
    throw new DoctorError("--dry-run requires --fix.");
  if (
    options.trackAliases &&
    (!options.fix || new Set(options.packages).size !== 1)
  )
    throw new DoctorError(
      "--track-aliases requires --fix and one selected package.",
    );
  if (options.sandboxHost) {
    const name = "@absolutejs/agent-sandbox";
    if (
      options.packages?.length !== 1 ||
      options.packages[0] !== name ||
      options.all ||
      options.production ||
      options.metadataOnly ||
      options.build ||
      options.trackAliases ||
      options.evidence ||
      options.localOperations ||
      options.signal?.aborted
    )
      throw new DoctorError("Use --host with Sandbox only.");
    const { entries } = selected(options);
    if (entries[0]?.info.version !== "0.4.0")
      throw new DoctorError(
        "Install @absolutejs/agent-sandbox 0.4.0 to match this Doctor host probe.",
      );
    const { inspectSandboxHost } = await import("@absolutejs/agent-sandbox");
    const probe = options.sandboxHost;
    const result = await inspectSandboxHost(
      probe.backend === "microvm"
        ? { backend: "microvm", kernel: probe.kernel }
        : { backend: probe.backend },
      { fix: options.fix, dryRun: options.dryRun },
    );
    const repair =
      probe.backend === "microvm"
        ? "private directories and signed helper"
        : "private directories, signed helper and bundled offline Docker image";
    const instructions: Record<string, string> = {
      "signed-assets":
        "Run as an unprivileged Linux x64 or arm64 account and verify package integrity.",
      "private-directories":
        "Use a private supervisor-owned home. Review existing directory ownership and symlinks before provisioning.",
      "workspace-helper":
        "Check openat2 support and executable permissions. Quarantine any changed helper before reinstalling.",
      "kvm-kernel":
        "Check x64, /dev/kvm access, QEMU and the independent kernel digest.",
      "identity-probe":
        "Check guest startup and UID 65534. Do not serve traffic until the probe succeeds.",
      "docker-image-runtime":
        "Check local Docker access, cgroup v2 limits, seccomp, signed image and " +
        (probe.backend === "gvisor" ? "runsc" : "runc") +
        ".",
    };
    const detail = result.blocked
      ? "Blocked at " +
        result.blocked +
        ". " +
        (instructions[result.blocked] ?? "Check host permissions.")
      : "Verified " + result.checks.join(", ") + ".";
    return report(entries, [
      {
        id: name + "/host",
        package: name,
        label: "Sandbox " + probe.backend + " host",
        detail: result.preview
          ? "Preview only. Provision " + repair + ". " + detail
          : detail +
            " " +
            (result.ready
              ? result.image
              : "Use --fix --dry-run to preview local setup."),
        status: result.blocked ? "fail" : result.preview ? "warn" : "ok",
      },
    ]);
  }
  if (!options.fix) return inspectProject(options);
  if (options.build || options.metadataOnly || options.all)
    throw new DoctorError("Repairs require local diagnostics.");
  const sync: DriftPlan = { edits: [], skipped: [] };
  const initial = await inspectProject(options, sync);
  const operations: Operation[] = options.packages?.length
    ? []
    : [...(options.localOperations ?? [])];
  if (!options.trackAliases)
    for (const check of initial.checks) {
      if (check.status !== "warn" && check.status !== "fail") continue;
      const op = check.proposal?.operation;
      if (op) operations.push(op);
    }
  if (options.signal?.aborted) throw new DoctorError("Cancelled.");
  let result = initial;
  const aliases =
    !options.trackAliases &&
    options.packages?.length &&
    initial.checks.some((c) => c.id.endsWith("/preset") && c.status === "warn")
      ? (await import("./aliasRepair.js")).aliasRepairs(
          options.root ?? process.cwd(),
          initial,
          selected(options).entries,
          options.signal,
        )
      : { edits: [], skipped: [] };
  if (options.signal?.aborted) throw new DoctorError("Cancelled.");
  const repairs = await transaction(
    options.root ?? process.cwd(),
    operations,
    !!options.dryRun,
    async () => {
      const remaining: DriftPlan = { edits: [], skipped: [] };
      result = await inspectProject(
        { ...options, trackAliases: false },
        remaining,
      );
      if (aliases.edits.length || sync.edits.length) {
        const changed = new Set(
          [...aliases.edits, ...sync.edits].map((e) => e.target),
        );
        if (
          remaining.edits.some((e) => changed.has(e.target)) ||
          remaining.skipped.some(
            (e) =>
              (changed.has(e.target) || e.target === "project") &&
              !sync.skipped.some(
                (s) => s.target === e.target && s.reason === e.reason,
              ),
          )
        )
          throw Error();
        const current = new Map(result.checks.map((c) => [c.id, c]));
        if (
          initial.checks.some(
            (c) =>
              (c.source || c.id.includes("/provider/call.")) &&
              current.get(c.id)?.status !== c.status,
          ) ||
          result.checks.some(
            (c) =>
              c.id.endsWith("/source/partial") ||
              c.id.endsWith("/provider/limit") ||
              c.id.endsWith("/provider/partial"),
          ) ||
          (aliases.edits.length > 0 &&
            !aliases.skipped.length &&
            result.checks.some(
              (c) => c.id.endsWith("/preset") && c.status === "warn",
            ))
        )
          throw Error();
      }
      if (
        options.signal?.aborted ||
        result.checks.some(
          (c) =>
            c.status === "fail" &&
            !initial.checks.some(
              (old) => old.id === c.id && old.status === "fail",
            ),
        )
      )
        throw Error();
    },
    [...aliases.edits, ...sync.edits],
  );
  repairs.push(...aliases.skipped, ...sync.skipped);
  return { ...result, repairs };
}
