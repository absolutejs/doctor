import { spawn } from "node:child_process";
import {
  constants,
  lstatSync,
  openSync,
  fstatSync,
  createReadStream,
  closeSync,
} from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { DoctorError, record } from "./discover.js";

export class CompilerFailure extends DoctorError {
  constructor() {
    super(
      "Bun compiler check failed. Run bun check --no-script --aot locally for details.",
    );
  }
}
const limit = 128 * 1024 * 1024;
const lineLimit = 1024 * 1024;
const invalid = () =>
  new DoctorError(
    "Expected a complete Bun 1.5 --explain=json report within the size limits.",
  );
const count = (n: unknown) => {
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0)
    throw invalid();
  return n;
};

// A compiler entry can include an entire minified file. Bound a record before
// decoding it and never put raw diagnostics or compiler strings into a report.
async function* lines(stream: AsyncIterable<Uint8Array>) {
  let size = 0,
    used = 0;
  const line = Buffer.allocUnsafe(lineLimit);
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > limit) throw invalid();
    for (let start = 0; start < chunk.length; ) {
      const newline = chunk.indexOf(10, start);
      const end = newline < 0 ? chunk.length : newline;
      if (used + end - start > lineLimit) throw invalid();
      line.set(chunk.subarray(start, end), used);
      used += end - start;
      if (newline < 0) break;
      yield line.toString("utf8", 0, used).trim();
      used = 0;
      start = end + 1;
    }
  }
  if (used) yield line.toString("utf8", 0, used).trim();
}

function source(path: string) {
  const file = path.replaceAll("\\", "/");
  return file.length <= 180 &&
    /^[\w@.-]+(?:\/[\w@.-]+)*\.[cm]?[jt]sx?$/.test(file) &&
    !file.split("/").some((part) => part === ".." || part === "node_modules")
    ? file
    : "<external>";
}

const advice = {
  "changed-shape": "Initialize object fields together before the loop.",
  "exposed-object":
    "Keep the object local or copy the fields used in the loop.",
  "exposed-variable": "Keep the binding local when possible.",
  "builtin-result":
    "Validate and copy the fields needed from the external value.",
  "property-read": "Check the shape of the object supplying this property.",
  "call-result": "Check the return type and the values returned by the callee.",
  "unknown-callee": "Use a direct call when the target is known.",
  "lost-track": "Check where the value loses its type.",
  "unknown-object": "Check the object shape at the point of use.",
};
type Topic = keyof typeof advice;
type Finding = {
  file: string;
  line: number;
  column: number;
  topic: Topic;
  inLoop: boolean;
  warning: boolean;
  rank: number;
};
export async function readCompiler(stream: AsyncIterable<Uint8Array>) {
  let header: { causes: number; dynamicCalls: number } | undefined;
  let seen = 0,
    warnings = 0,
    dependencies = 0,
    loopWarnings = 0,
    diagnostics = 0,
    errors = 0;
  const top: Finding[] = [];
  const priority = (f: Finding) => Number(f.warning) * 2 + Number(f.inLoop);
  for await (const text of lines(stream)) {
    if (!text) continue;
    if (!text.startsWith("{")) {
      const diag = /\(\d+,\d+\): (warning|error) TS\d+:/.exec(text);
      if (!diag) throw invalid();
      diagnostics++;
      if (diag[1] === "error") errors++;
      continue;
    }
    let row: unknown;
    try {
      row = JSON.parse(text);
    } catch {
      throw invalid();
    }
    if (!record(row)) throw invalid();
    if (!header) {
      if (
        !record(row.calls) ||
        !record(row.accesses) ||
        !record(row.dependencyAccesses)
      )
        throw invalid();
      for (const bucket of [row.accesses, row.dependencyAccesses]) {
        for (const key of ["byName", "tested", "free"]) count(bucket[key]);
      }
      header = {
        causes: count(row.causes),
        dynamicCalls: count(row.calls.unknown),
      };
      continue;
    }
    if (
      count(row.rank) !== ++seen ||
      seen > header.causes ||
      (row.level !== "warn" && row.level !== "note") ||
      typeof row.runs !== "string" ||
      !["once", "per-call", "in-loop"].includes(row.runs) ||
      typeof row.inDependency !== "boolean" ||
      typeof row.file !== "string" ||
      typeof row.why !== "string" ||
      typeof row.reason !== "string" ||
      !count(row.line) ||
      !count(row.column)
    )
      throw invalid();
    if (row.inDependency) {
      dependencies++;
      continue;
    }
    const warning = row.level === "warn",
      inLoop = row.runs === "in-loop";
    if (warning) {
      warnings++;
      if (inLoop) loopWarnings++;
    }
    const topic = Object.hasOwn(advice, row.why)
      ? row.why
      : Object.hasOwn(advice, row.reason)
        ? row.reason
        : "unknown-object";
    const item = {
      file: source(row.file),
      line: count(row.line),
      column: count(row.column),
      rank: seen,
      warning,
      inLoop,
      topic: topic as Topic,
    };
    if (top.length < 10 || priority(item) > priority(top[top.length - 1]!)) {
      top.push(item);
      top.sort((a, b) => priority(b) - priority(a) || a.rank - b.rank);
      if (top.length > 10) top.pop();
    }
  }
  if (!header || seen !== header.causes) throw invalid();
  return {
    ...header,
    warnings,
    loopWarnings,
    dependencies,
    diagnostics,
    errors,
    top: top.map((f) => ({ ...f, suggestion: advice[f.topic] })),
  };
}

async function saved(path: string) {
  const before = lstatSync(path);
  if (!before.isFile() || before.size > limit) throw invalid();
  const fd = openSync(
    path,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const file = fstatSync(fd);
    if (
      !file.isFile() ||
      file.ino !== before.ino ||
      file.dev !== before.dev ||
      file.size !== before.size
    )
      throw invalid();
    return await readCompiler(createReadStream(path, { fd, autoClose: false }));
  } finally {
    closeSync(fd);
  }
}

async function live(path: string) {
  const entry = resolve(path);
  const local = relative(process.cwd(), entry);
  if (!/^1\.5\./.test(Bun.version))
    throw new DoctorError("Live compiler checks require Bun 1.5.");
  if (
    isAbsolute(local) ||
    local.split(/[\\/]/).includes("..") ||
    !lstatSync(entry).isFile()
  )
    throw invalid();
  const child = spawn(
    process.execPath,
    ["check", "--no-script", "--aot", "--explain=json", entry],
    {
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 120000,
      killSignal: "SIGKILL",
    },
  );
  const done = new Promise<number | null>((resolve) => {
    child.once("error", () => resolve(null));
    child.once("close", resolve);
  });
  try {
    const data = await readCompiler(child.stdout);
    if ((await done) !== 0) throw new CompilerFailure();
    return data;
  } catch (error) {
    if (child.exitCode === null && child.signalCode === null)
      child.kill("SIGKILL");
    const code = await done;
    if (code !== 0 && code !== null) throw new CompilerFailure();
    if (child.signalCode)
      throw new DoctorError("Compiler stopped before completing its report.");
    throw error;
  }
}

export async function compilerCommand(args: readonly string[]) {
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i]!;
    if (key === "--compiler" || key === "--json") continue;
    const value = args[++i];
    if (
      !["--entry", "--evidence", "--baseline"].includes(key) ||
      options.has(key) ||
      !value ||
      value.startsWith("-")
    )
      throw new DoctorError(
        "Use --compiler with --entry or --evidence, optionally --baseline and --json.",
      );
    options.set(key, value);
  }
  const entry = options.get("--entry"),
    evidence = options.get("--evidence"),
    baseline = options.get("--baseline");
  if (Boolean(entry) === Boolean(evidence))
    throw new DoctorError(
      "Specify exactly one compiler entry or evidence file.",
    );
  try {
    const prior = baseline ? await saved(baseline) : undefined;
    const report = entry ? await live(entry) : await saved(evidence!);
    const delta = prior
      ? {
          warnings: report.warnings - prior.warnings,
          dynamicCalls: report.dynamicCalls - prior.dynamicCalls,
        }
      : undefined;
    return {
      schemaVersion: 1,
      kind: "bun-compiler",
      ...report,
      delta,
      exitCode: report.errors ? 1 : 0,
    };
  } catch (error) {
    if (error instanceof DoctorError) throw error;
    throw new DoctorError(
      "Unable to read compiler input. Check the local file and permissions.",
    );
  }
}

export function formatCompiler(r: Awaited<ReturnType<typeof compilerCommand>>) {
  return [
    `Bun compiler · ${r.errors} errors, ${r.warnings} first-party performance warnings (${r.loopWarnings} in loops), ${r.dynamicCalls} dynamic calls`,
    ...(r.delta
      ? [
          `Change from baseline · warnings ${r.delta.warnings}, dynamic calls ${r.delta.dynamicCalls}`,
        ]
      : []),
    ...r.top.map(
      (f) =>
        `${f.warning ? "WARN" : "NOTE"} ${f.file}:${f.line}:${f.column} ${f.inLoop ? "(loop) " : ""}${f.suggestion}`,
    ),
  ].join("\n");
}
