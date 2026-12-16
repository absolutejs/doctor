#!/usr/bin/env bun
import { diagnose, DoctorError, listPackages, type Report } from "./index.js";

const usage = `absolute-doctor [--list] [--json] [--package <name>] [--queue]

Inspect installed direct dependencies with an AbsoluteJS manifest.
Repeat --package to focus on several packages. Official @absolutejs packages
also support short selectors. No package entry point is executed.
Exit codes are 0 for no failures, 1 for failed checks and 2 for invalid input.`;

function format(report: Report) {
  const lines: string[] = [];
  for (const pkg of report.packages) {
    lines.push(pkg.name + "@" + pkg.version);
    for (const c of report.checks)
      if (c.package === pkg.name)
        lines.push(
          "  " + c.status.toUpperCase() + "  " + c.label + " — " + c.detail,
        );
  }
  if (!lines.length)
    return "No installed direct dependencies declare AbsoluteJS manifests.";
  lines.push(
    ["ok", "warn", "fail", "skip"]
      .map((s) => report.checks.filter((c) => c.status === s).length + " " + s)
      .join(" · "),
  );
  return lines.join("\n");
}

const args = process.argv.slice(2);
const json = args.includes("--json");
function main() {
  const packages: string[] = [];
  if (args.includes("--help")) {
    console.log(json ? JSON.stringify({ usage }) : usage);
    return;
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--list" || arg === "--json") continue;
    if (arg === "--package") {
      const name = args[++i];
      if (!name || name.startsWith("-"))
        throw new DoctorError("Expected a package name after --package.");
      packages.push(name);
    } else if (
      /^--[a-z0-9][a-z0-9-]*$/.test(arg) &&
      ![
        "--all",
        "--fix",
        "--install",
        "--build",
        "--types",
        "--dry-run",
      ].includes(arg)
    ) {
      packages.push("@absolutejs/" + arg.slice(2));
    } else throw new DoctorError("Invalid arguments. See --help.");
  }
  if (args.includes("--list")) {
    const list = listPackages({ packages });
    console.log(
      json
        ? JSON.stringify({ schemaVersion: 1, packages: list })
        : list
            .map(
              (p) =>
                p.name +
                "@" +
                p.version +
                "  manifest " +
                p.contract +
                "  " +
                p.state,
            )
            .join("\n") ||
            "No installed direct dependencies declare AbsoluteJS manifests.",
    );
    return;
  }
  const report = diagnose({ packages });
  console.log(json ? JSON.stringify(report) : format(report));
  process.exitCode = report.exitCode;
}
try {
  main();
} catch (error) {
  const message =
    error instanceof DoctorError
      ? error.message
      : "Unable to inspect the project. Check local file permissions.";
  if (json)
    console.log(
      JSON.stringify({ schemaVersion: 1, error: message, exitCode: 2 }),
    );
  else console.error(message);
  process.exitCode = 2;
}
