import { DoctorError, type Report, type PackageInfo } from "./index.js";

import { formatRepairs } from "./repairs.js";
export function format(report: Report) {
  const lines: string[] = report.repairs ? [formatRepairs(report.repairs)] : [];
  for (const pkg of report.packages) {
    lines.push(pkg.name + "@" + pkg.version);
    for (const c of report.checks)
      if (c.package === pkg.name)
        lines.push(
          "  " +
            c.status.toUpperCase() +
            "  " +
            c.label +
            " — " +
            c.detail +
            (c.proposal ? " — Suggested fix: " + c.proposal.summary : ""),
        );
  }
  if (!lines.length)
    return "No installed direct dependencies participate in Doctor.";
  lines.push(
    ["ok", "warn", "fail", "skip"]
      .map((s) => report.checks.filter((c) => c.status === s).length + " " + s)
      .join(" · "),
  );
  return lines.join("\n");
}

export function formatList(list: PackageInfo[]) {
  return (
    list
      .map(
        (p) =>
          p.name +
          "@" +
          p.version +
          "  manifest " +
          p.contract +
          "  " +
          p.state +
          (p.provider
            ? "  provider " +
              p.provider.contract +
              "  " +
              p.provider.state +
              (p.provider.build ? "  supports --build" : "")
            : ""),
      )
      .join("\n") || "No participating packages installed."
  );
}

const common = [
  "--host",
  "--gvisor",
  "--fix",
  "--track-aliases",
  "--dry-run",
  "--build",
  "--list",
  "--json",
  "--all",
  "--metadata-only",
  "--production",
  "--require-managed-schedules",
];
const framework = ["--framework-only", "--install", "--types"];
const reserved = [...framework, "--help", "--install", "--dry-run"];

export function parseDoctorArgs(
  args: readonly string[],
  host: "framework" | "standalone" = "standalone",
) {
  const packages: string[] = [];
  let kernel: string | undefined, sha256: string | undefined;
  let evidence: string | undefined;
  const flags = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--kernel" || arg === "--sha256") {
      const value = args[++i];
      if (
        !value ||
        value.startsWith("-") ||
        (arg === "--kernel" ? kernel : sha256)
      )
        throw new DoctorError("Supply one kernel path and one SHA-256 digest.");
      if (arg === "--kernel") kernel = value;
      else sha256 = value;
    } else if (arg === "--evidence") {
      const path = args[++i];
      if (evidence || !path || path.startsWith("-"))
        throw new DoctorError("Supply one local report after --evidence.");
      evidence = path;
    } else if (arg === "--package") {
      const name = args[++i];
      if (!name || name.startsWith("-"))
        throw new DoctorError("Expected a package name after --package.");
      packages.push(name);
    } else if (
      common.includes(arg) ||
      (host === "framework" && framework.includes(arg))
    )
      flags.add(arg);
    else if (/^--[a-z0-9][a-z0-9-]*$/.test(arg) && !reserved.includes(arg))
      packages.push("@absolutejs/" + arg.slice(2));
    else throw new DoctorError("Invalid arguments. See --help.");
  }
  const list = flags.has("--list"),
    json = flags.has("--json"),
    metadataOnly = flags.has("--metadata-only"),
    all = flags.has("--all"),
    frameworkOnly = flags.has("--framework-only"),
    types = flags.has("--types"),
    fix = flags.has("--fix");
  const focused = packages.length > 0;
  const probe = flags.has("--host");
  if (
    (probe || kernel || sha256 || flags.has("--gvisor")) &&
    (!probe ||
      packages.length !== 1 ||
      packages[0] !== "@absolutejs/agent-sandbox" ||
      evidence ||
      [...flags].some(
        (x) =>
          !["--json", "--host", "--fix", "--dry-run", "--gvisor"].includes(x),
      ) ||
      ((kernel || sha256) &&
        (!kernel?.startsWith("/") ||
          !sha256 ||
          !/^[a-f0-9]{64}$/.test(sha256) ||
          flags.has("--gvisor"))))
  )
    throw new DoctorError(
      "Use --agent-sandbox --host alone with optional --fix, --dry-run, --json and either --gvisor or --kernel /path --sha256 digest.",
    );

  if (
    evidence &&
    (new Set(packages).size !== 1 ||
      all ||
      list ||
      metadataOnly ||
      fix ||
      types ||
      frameworkOnly ||
      flags.has("--build"))
  )
    throw new DoctorError(
      "--evidence requires one package and a read-only source scan.",
    );
  const install = flags.has("--install"),
    dryRun = flags.has("--dry-run");
  if ((install || dryRun) && !fix)
    throw new DoctorError("--dry-run and --install require --fix.");
  if (flags.has("--track-aliases") && (!fix || new Set(packages).size !== 1))
    throw new DoctorError(
      "--track-aliases requires --fix and one selected package.",
    );
  if (install && focused)
    throw new DoctorError(
      "--install is limited to framework dependency repairs.",
    );
  if (fix && (list || metadataOnly || flags.has("--build") || types))
    throw new DoctorError(
      "Choose --fix without --types, --build, --list or --metadata-only.",
    );
  const build = flags.has("--build");
  const strict = flags.has("--require-managed-schedules");
  if (
    strict &&
    (fix || frameworkOnly || (!all && !packages.includes("@absolutejs/queue")))
  )
    throw new DoctorError(
      "Use --require-managed-schedules with --queue or --all for a read-only scan.",
    );
  const production = strict || flags.has("--production");
  if (
    production &&
    (!(focused || all || frameworkOnly) ||
      list ||
      metadataOnly ||
      build ||
      (frameworkOnly && fix) ||
      types)
  )
    throw new DoctorError(
      host === "framework"
        ? "Use --production with a package, --all or a read-only --framework-only scan."
        : "--production requires a source scan. Select a package or use --all.",
    );
  if (build && (new Set(packages).size !== 1 || list || metadataOnly || all))
    throw new DoctorError(
      "--build requires exactly one selected provider and cannot be used with --all, --list or --metadata-only.",
    );
  if (
    (all && (focused || metadataOnly || list)) ||
    ((frameworkOnly || types) && (list || focused || metadataOnly)) ||
    (frameworkOnly && all) ||
    (fix && all)
  )
    throw new DoctorError(
      "Conflicting Doctor flags. Select one scope. Choose one compatible scope.",
    );
  return {
    packages: [...new Set(packages)],
    ...(probe
      ? {
          sandboxHost:
            kernel && sha256
              ? {
                  backend: "microvm" as const,
                  kernel: { path: kernel, sha256 },
                }
              : {
                  backend: flags.has("--gvisor")
                    ? ("gvisor" as const)
                    : ("docker" as const),
                },
        }
      : {}),
    ...(evidence ? { evidence } : {}),
    build,
    ...(production ? { production: true } : {}),
    ...(strict ? { requireManagedSchedules: true } : {}),
    json,
    list,
    metadataOnly,
    all,
    frameworkOnly,
    fix,
    ...(flags.has("--track-aliases") ? { trackAliases: true } : {}),
    install,
    dryRun,
    types,
    includeFramework:
      host === "framework" && !list && !metadataOnly && !focused,
  };
}
