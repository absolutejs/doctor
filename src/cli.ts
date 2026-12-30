#!/usr/bin/env bun
import {
  runDiagnostics,
  DoctorError,
  listPackages,
  format,
  formatList,
  parseDoctorArgs,
} from "./index.js";
const usage = `absolute-doctor [--list] [--metadata-only] [--all] [--json] [--package <name>] [--queue] [--production] [--require-managed-schedules] [--evidence <file>] [--build] [--fix [--dry-run] [--track-aliases]]

Use --compiler --entry <file> for a trusted Bun 1.5 AOT check or --compiler --evidence <file> for saved --explain=json output. Add --baseline <file> to compare or --json for structured results.
Inspect installed direct dependencies. Repeat --package for several names.
Official @absolutejs packages also support short selectors. Use --observability --production for managed browser and relay checks.
--agent-sandbox --host probes signed Linux tools and runs a disposable identity check. Add --gvisor or --kernel /path --sha256 digest for KVM. Use --fix --dry-run to preview offline provisioning.
--evidence reads a recent local report with --agent-conformance, --agent-exchange-provider-conformance, --agent, --deploy, --dispatch, --voice, --ai, --wallet, --wallet-stripe, --billing, --commerce, --queue, --compute or --sync.
--require-managed-schedules requires --queue or --all and rejects local or unverified scheduling.
--production reviews ephemeral stores and development flags with a package or --all.
NODE_ENV=production enables the same review. Production requires live mode for Stripe settlement reports.
--list and --metadata-only skip executable providers.
--fix creates missing directories and blank .env.example keys. With a package selected it can also copy inherited aliases into the app config. Preview with --fix --dry-run.
--track-aliases with one package and --fix tracks matching root aliases and leaves divergent entries alone.
--build allows one explicitly selected provider to run trusted build tools.
Exit codes are 0 for no failures, 1 for failed checks and 2 for invalid input.`;
const args = process.argv.slice(2);
const json = args.includes("--json");
async function main() {
  if (args.includes("--help")) {
    console.log(json ? JSON.stringify({ usage }) : usage);
    return;
  }
  if (args.includes("--compiler")) {
    const { compilerCommand, formatCompiler, CompilerFailure } = await import(
      "./compiler.js"
    );
    const report = await compilerCommand(args).catch((error: unknown) => {
      if (!(error instanceof CompilerFailure)) throw error;
      if (json)
        console.log(
          JSON.stringify({
            schemaVersion: 1,
            kind: "bun-compiler",
            error: error.message,
            exitCode: 1,
          }),
        );
      else console.error(error.message);
      process.exitCode = 1;
    });
    if (!report) return;
    console.log(json ? JSON.stringify(report) : formatCompiler(report));
    process.exitCode = report.exitCode;
    return;
  }
  const options = parseDoctorArgs(args);
  if (options.list) {
    const packages = listPackages(options);
    console.log(
      json
        ? JSON.stringify({ schemaVersion: 1, packages })
        : formatList(packages),
    );
    return;
  }
  const report = await runDiagnostics(options);
  console.log(json ? JSON.stringify(report) : format(report));
  process.exitCode = report.exitCode;
}
try {
  await main();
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
