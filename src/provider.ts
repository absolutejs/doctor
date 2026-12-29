import { mkdtempSync, rmSync, lstatSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { record } from "./discover.js";
import type { Check, RunOptions } from "./index.js";

import { validOperation, type Operation } from "./repairs.js";
export type Proposal = { id: string; summary: string; operation?: Operation };
export type Finding = {
  id: string;
  label: string;
  status: Check["status"];
  detail: string;
  proposal?: Proposal;
};
export type ProviderContext = {
  /** Available since Doctor 0.147.0. The host binds the scan to this installation. */
  reviewSource?: import("./providerSource.js").ReviewSource;
  repairOperations?: readonly Operation["kind"][];
  root: string;
  scope: "quick" | "focused" | "all";
  capabilities: readonly ["local", "build"?];
  signal: AbortSignal;
};
export type DiagnosticsProvider = {
  contract: 1;
  check: (
    context: ProviderContext,
  ) => readonly Finding[] | Promise<readonly Finding[]>;
};
export function defineDiagnostics(provider: DiagnosticsProvider) {
  return provider;
}

const identifier = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z][a-z0-9._-]{0,79}$/.test(value);
const text = (value: unknown, limit: number): value is string =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= limit &&
  !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(value);
function proposal(value: unknown): value is Proposal {
  return (
    record(value) &&
    Object.keys(value).every((k) =>
      ["id", "summary", "operation"].includes(k),
    ) &&
    (!("operation" in value) || validOperation(value.operation)) &&
    identifier(value.id) &&
    text(value.summary, 256)
  );
}
function finding(value: unknown): value is Finding {
  return (
    record(value) &&
    Object.keys(value).every((k) =>
      ["id", "label", "detail", "status", "proposal"].includes(k),
    ) &&
    identifier(value.id) &&
    text(value.label, 128) &&
    text(value.detail, 1024) &&
    ["ok", "fail", "warn", "skip"].some((s) => s === value.status) &&
    (value.proposal === undefined || proposal(value.proposal))
  );
}
function decode(name: string, file: string): Check[] {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 65536) throw Error();
  const response: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (
    !Array.isArray(response) ||
    response.length > 100 ||
    !response.every(finding)
  )
    throw Error();
  const unique = new Map<string, Check>();
  for (const result of response) {
    const id = name + "/provider/" + result.id;
    const previous = unique.get(id);
    if (
      previous &&
      (previous.status !== result.status ||
        JSON.stringify(previous.proposal) !== JSON.stringify(result.proposal))
    )
      throw Error();
    if (!previous) unique.set(id, { ...result, id, package: name });
  }
  return [...unique.values()];
}

function environment(build: boolean, dir: string) {
  const env: Record<string, string> = { TELEMETRY_OFF: "1" };
  for (const key of [
    "PATH",
    "Path",
    "SystemRoot",
    "SYSTEMROOT",
    "TEMP",
    "TMP",
    "TMPDIR",
    "LANG",
    "PATHEXT",
    "COMSPEC",
  ]) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  if (build) {
    for (const key of [
      "CARGO_HOME",
      "RUSTUP_HOME",
      "USERPROFILE",
      "HOME",
      "SDKROOT",
      "DEVELOPER_DIR",
      "LIB",
      "INCLUDE",
      "LIBPATH",
      "SystemDrive",
      "LOCALAPPDATA",
      "ProgramFiles",
      "ProgramFiles(x86)",
    ]) {
      const value = process.env[key];
      if (value) env[key] = value;
    }
    env.TMPDIR = env.TEMP = env.TMP = dir;
  }
  return env;
}
function stop(child: Bun.Subprocess) {
  try {
    if (process.platform === "win32") {
      Bun.spawnSync(["taskkill.exe", "/PID", String(child.pid), "/T", "/F"], {
        stdout: "ignore",
        stderr: "ignore",
        timeout: 1500,
      });
    } else process.kill(-child.pid, "SIGKILL");
  } catch {}
  if (child.exitCode === null)
    try {
      child.kill("SIGKILL");
    } catch {}
}
export async function runProvider(
  name: string,
  path: string,
  options: RunOptions,
): Promise<Check[]> {
  const failure = (detail: string): Check[] => [
    {
      package: name,
      id: name + "/provider",
      label: "Diagnostics provider",
      detail,
      status: "fail",
    },
  ];
  if (options.signal?.aborted) return failure("Cancelled.");
  const scope = options.packages?.length
    ? "focused"
    : options.all
      ? "all"
      : "quick";
  const timeout =
    options.timeoutMs ??
    (options.build ? 120000 : scope === "quick" ? 3000 : 10000);
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 120000)
    return failure("Invalid provider timeout.");
  let dir: string | undefined;
  try {
    dir = mkdtempSync(join(tmpdir(), "absolute-doctor-"));
    const file = join(dir, "result.json");
    const worker = join(
      import.meta.dir,
      "worker." + (import.meta.path.endsWith(".ts") ? "ts" : "js"),
    );
    const child = Bun.spawn(
      [
        process.execPath,
        "--no-install",
        "--no-env-file",
        worker,
        path,
        resolve(options.root ?? process.cwd()),
        scope,
        String(timeout),
        options.build ? "build" : "local",
        name,
        options.production ? "production" : "development",
      ],
      {
        cwd: dir,
        env: environment(!!options.build, dir),
        stdin: "ignore",
        stdout: "ignore",
        stderr: "ignore",
        detached: process.platform !== "win32",
      },
    );
    let interrupted: string | undefined;
    const abort = () => {
      if (!interrupted) {
        interrupted = options.signal?.aborted
          ? "Cancelled."
          : "Provider timed out.";
        stop(child);
      }
    };
    const timer = setTimeout(abort, timeout);
    options.signal?.addEventListener("abort", abort, { once: true });
    try {
      const code = await child.exited;
      if (interrupted) return failure(interrupted);
      if (code !== 0)
        return failure("Provider failed. Inspect its diagnostics export.");
      return decode(name, file);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
    }
  } catch {
    return failure("Invalid or missing provider response.");
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}
