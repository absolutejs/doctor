import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { DoctorError, record } from "./discover.js";

export type Operation =
  | { kind: "mkdir"; path: string }
  | { kind: "env-example"; key: string };
export type Repair = {
  target: string;
  action: string;
  status: "planned" | "applied" | "skipped";
  reason?: string;
};
export function validOperation(op: unknown): op is Operation {
  if (!record(op) || Object.keys(op).length !== 2) return false;
  if (op.kind === "env-example")
    return (
      typeof op.key === "string" &&
      /^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(op.key)
    );
  if (
    op.kind !== "mkdir" ||
    typeof op.path !== "string" ||
    op.path.length > 240
  )
    return false;
  const parts = op.path.split("/");
  return (
    parts.length <= 16 &&
    parts.every(
      (p) =>
        /^[\w@-][\w@. -]*$/.test(p) &&
        !/[. ]$/.test(p) &&
        !/^(node_modules|con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p),
    )
  );
}
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });
export function readTarget(path: string) {
  const file = stat(path);
  if (!file) return;
  if (!file.isFile() || file.nlink !== 1 || file.size > 1024 * 1024)
    throw Error();
  const bytes = readFileSync(path);
  if (bytes.includes(0) || !Buffer.from(bytes.toString()).equals(bytes))
    throw Error();
  return bytes.toString();
}
// Never truncate the original file. Recheck the exact preimage before committing.
function replace(
  path: string,
  before: string | undefined,
  after: string | undefined,
) {
  if (readTarget(path) !== before) throw Error();
  if (after === undefined) {
    unlinkSync(path);
    return;
  }
  if (before === undefined) {
    writeFileSync(path, after, { flag: "wx", mode: 0o600 });
    return;
  }
  const tmp = path + "." + randomUUID();
  writeFileSync(tmp, after, { flag: "wx", mode: lstatSync(path).mode & 0o777 });
  try {
    if (readTarget(path) !== before) throw Error();
    renameSync(tmp, path);
  } finally {
    if (stat(tmp)) unlinkSync(tmp);
  }
}
function inspectDir(root: string, target: string) {
  let path = root;
  const missing: string[] = [];
  for (const part of target.split("/")) {
    path = join(path, part);
    const entry = stat(path);
    if (!entry) missing.push(path);
    else if (!entry.isDirectory()) throw Error();
  }
  return missing;
}
export function formatRepairs(repairs: readonly Repair[]) {
  return (
    repairs
      .map(
        (r) =>
          r.status.toUpperCase() +
          "  " +
          r.action +
          "  " +
          r.target +
          (r.reason ? " — " + r.reason : ""),
      )
      .join("\n") || "No local repairs."
  );
}
// Changes are additive. Each undo step owns only its exact postimage.
export async function repairLocal(
  root: string,
  ops: readonly Operation[],
  dryRun: boolean,
  verify: () => Promise<void>,
) {
  return transaction(root, ops, dryRun, verify, []);
}

export type ConfigEdit = {
  target: string;
  action: string;
  before: string | undefined;
  after: string;
};
export async function transaction(
  root: string,
  ops: readonly Operation[],
  dryRun: boolean,
  verify: () => Promise<void>,
  edits: readonly ConfigEdit[],
) {
  if (ops.length > 1024)
    throw new DoctorError("Too many repairs. Select one package.");
  root = realpathSync(root);
  const results: Repair[] = [];
  const dirs: string[] = [];
  const file = join(root, ".env.example");
  const keys = new Set<string>();
  const seen = new Set<string>();
  let before: string | undefined;
  let postimage: string | undefined;
  const undo: (() => void)[] = [];
  for (const op of ops) {
    if (!validOperation(op)) {
      results.push({
        target: "project",
        action: "Invalid repair",
        status: "skipped",
        reason: "Unsafe path or key.",
      });
      continue;
    }
    const target = op.kind === "mkdir" ? op.path : ".env.example";
    const action =
      op.kind === "mkdir" ? "Create directory" : "Add blank " + op.key;
    const id = action + " " + target;
    if (seen.has(id)) continue;
    seen.add(id);
    try {
      if (op.kind === "mkdir") {
        if (!inspectDir(root, target).length) continue;
        dirs.push(target);
      } else {
        if (!keys.size) before = readTarget(file);
        if (
          new RegExp("^\\s*(?:export\\s+)?" + op.key + "\\s*=", "m").test(
            before ?? "",
          )
        )
          continue;
        keys.add(op.key);
      }
      results.push({ action, target, status: "planned" });
    } catch {
      results.push({
        action,
        target,
        status: "skipped",
        reason:
          "Unsafe or conflicting target. Check links, permissions and file type.",
      });
    }
  }
  function configPath(target: string) {
    const path = join(root, target);
    if (realpathSync(dirname(path)) !== dirname(path)) throw Error();
    return path;
  }
  for (const { target, action } of edits)
    results.push({ action, target, status: "planned" });
  if (dryRun || (!dirs.length && !keys.size && !edits.length)) return results;
  try {
    for (const dir of dirs) {
      for (const path of inspectDir(root, dir)) {
        mkdirSync(path);
        const { dev, ino } = lstatSync(path);
        undo.push(() => {
          const current = lstatSync(path);
          if (
            !current.isDirectory() ||
            current.dev !== dev ||
            current.ino !== ino
          )
            throw Error();
          rmdirSync(path);
        });
      }
    }
    if (keys.size) {
      const eol = before?.includes("\r\n") ? "\r\n" : "\n";
      const after =
        (before ?? "") +
        (before && !before.endsWith("\n") ? eol : "") +
        [...keys].map((k) => k + "=" + eol).join("");
      postimage = after;
      replace(file, before, after);
      undo.push(() => replace(file, after, before));
    }
    for (const edit of edits) {
      replace(configPath(edit.target), edit.before, edit.after);
      undo.push(() =>
        replace(configPath(edit.target), edit.after, edit.before),
      );
    }
    await verify();
    for (const edit of edits)
      if (readTarget(configPath(edit.target)) !== edit.after) throw Error();
    if (keys.size && readTarget(file) !== postimage) throw Error();
    if (dirs.some((d) => inspectDir(root, d).length)) throw Error();
    for (const r of results) if (r.status === "planned") r.status = "applied";
    return results;
  } catch {
    let partial = false;
    for (const revert of undo.reverse())
      try {
        revert();
      } catch {
        partial = true;
      }
    throw new DoctorError(
      "Local repair failed. " +
        (partial
          ? "Rollback incomplete. Inspect changed targets."
          : "Owned changes reverted.") +
        " Targets: " +
        [
          ...dirs,
          ...edits.map((e) => e.target),
          ...(keys.size ? [".env.example"] : []),
        ].join(", "),
    );
  }
}
