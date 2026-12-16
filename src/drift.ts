import { realpathSync } from "node:fs";
import { join, basename } from "node:path";
import {
  parseTree,
  modify,
  applyEdits,
  visit,
  type ParseError,
} from "jsonc-parser";
import type { Check, RunOptions } from "./index.js";
import { record } from "./discover.js";
import { readTarget, type ConfigEdit, type Repair } from "./repairs.js";
import { removalGuard } from "./usage.js";
import { inventory } from "./inventory.js";
import { inheritedSettings } from "./modules.js";
import { local, fields, additions } from "./aliasSettings.js";
import { baselineEdit, decode, encode, hash, suffix } from "./aliasState.js";

export type DriftPlan = { edits: ConfigEdit[]; skipped: Repair[] };
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const fingerprint = (value: unknown) =>
  value === undefined ? undefined : hash(value);
function config(file: string) {
  const before = readTarget(file);
  if (!before || Buffer.byteLength(before) > 262144) throw Error();
  const text = before.replace(/^\uFEFF/, "");
  const errors: ParseError[] = [];
  const tree = parseTree(text, errors, { allowTrailingComma: true });
  if (!tree || errors.length) throw Error();
  const options = fields(tree).get("compilerOptions");
  const table = options && fields(options).get("paths");
  if (table) fields(table);
  const raw: unknown = Bun.JSONC.parse(before);
  if (!record(raw) || !record(raw.compilerOptions) || !raw.extends)
    throw Error();
  return { before, raw, opts: raw.compilerOptions };
}
function comments(text: string) {
  const tokens: string[] = [];
  visit(text, {
    onComment: (i, n) => {
      tokens.push(text.slice(i, i + n));
    },
  });
  return tokens;
}
function change(before: string, path: string[], value: unknown) {
  const body = before.replace(/^\uFEFF/, "");
  const after = applyEdits(
    body,
    modify(body, ["compilerOptions", ...path], value, {}),
  );
  if (!same(comments(body), comments(after))) throw Error();
  return before.slice(0, before.length - body.length) + after;
}
function adopt(
  root: string,
  file: string,
  pkg: string,
  resolve: ReturnType<typeof inheritedSettings>,
) {
  const { raw, opts } = config(file);
  for (const base of [true, false]) {
    try {
      const values = additions(root, resolve(file, true, base));
      const paths = opts.paths;
      if (!record(values.paths) || !record(paths)) continue;
      if (values.baseUrl !== undefined && !same(opts.baseUrl, values.baseUrl))
        continue;
      const entries = Object.entries(values.paths);
      const matching = entries.filter(([k, v]) => same(paths[k], v));
      if (!matching.length) continue;
      const partial =
        matching.length !== entries.length ||
        matching.length !== Object.keys(paths).length;
      // Never take ownership of a shared base URL for a partial table.
      // Resolve again with the local base so subsequent reads agree.
      if (partial && base) continue;
      return baselineEdit(
        root,
        local(root, file),
        raw.extends,
        [pkg],
        partial ? { paths: Object.fromEntries(matching) } : values,
        partial,
      );
    } catch {
      /* A previous repair may have retained a local baseUrl. */
    }
  }
  throw Error();
}

// Reconcile per key. Only the last value Doctor wrote is replaceable.
// A local deletion is an override too, including when the preset changes.
function compare(
  root: string,
  target: string,
  text: string,
  state: ReturnType<typeof decode>,
  resolve: ReturnType<typeof inheritedSettings>,
  referenced: (key: string) => boolean,
) {
  const file = join(root, target);
  const { before, opts, raw } = config(file);
  if (state.extendsHash !== hash(raw.extends)) throw Error();
  const use = resolve(file, !!state.paths, !!state.baseUrl);
  if (!same(raw, use.document)) throw Error();
  const desired = additions(root, use);
  const paths = state.paths;
  const next = desired.paths,
    existing = opts.paths;
  const updates: string[] = [],
    conflicts: string[] = [];
  let after = before;
  if (state.baseUrl && state.baseUrl !== fingerprint(opts.baseUrl))
    throw Error();
  if (state.baseUrl && typeof desired.baseUrl !== "string") throw Error();
  if (!state.baseUrl && desired.baseUrl !== undefined) throw Error();
  const rebasing = state.baseUrl !== fingerprint(desired.baseUrl);
  if (
    rebasing &&
    existing &&
    (!record(existing) ||
      !paths ||
      Object.keys(existing).some(
        (k) => fingerprint(existing[k]) !== paths[k],
      ) ||
      Object.keys(paths).some((k) => !(k in existing)))
  )
    throw Error();
  if (paths) {
    if (!record(existing) || !record(next)) throw Error();
    const keys = new Set(Object.keys(paths));
    if (state.version === 1) for (const key of Object.keys(next)) keys.add(key);
    if (keys.size > 256) throw Error();
    for (const key of keys) {
      const old = paths[key],
        value = next[key],
        current = existing[key],
        fresh = fingerprint(value);
      if (fresh === old) continue;
      if (fingerprint(current) !== old && (!old || !same(current, value))) {
        conflicts.push(key + " (local change)");
        continue;
      }
      if (value === undefined && current !== undefined && referenced(key)) {
        conflicts.push(key + " (possibly in use)");
        continue;
      }
      if (!same(current, value)) after = change(after, ["paths", key], value);
      if (fresh === undefined) delete paths[key];
      else paths[key] = fresh;
      updates.push(
        value === undefined
          ? "Remove " + key
          : (old ? "Update " : "Add ") + key + " " + JSON.stringify(value),
      );
    }
  }
  if (rebasing) {
    if (conflicts.length) throw Error();
    after = change(after, ["baseUrl"], desired.baseUrl);
    state.baseUrl = hash(desired.baseUrl);
    updates.push("Update baseUrl " + JSON.stringify(desired.baseUrl));
  }
  const edits: ConfigEdit[] = [];
  if (updates.length) {
    if (Buffer.byteLength(after) > 262144) throw Error();
    const parsed: unknown = Bun.JSONC.parse(after);
    if (!record(parsed) || !record(parsed.compilerOptions)) throw Error();
    if (after !== before)
      edits.push({ target, before, after, action: updates.join(", ") });
    const saved = encode(state);
    decode(saved, target);
    edits.push({
      target: target + suffix,
      before: text,
      after: saved,
      action: "Refresh alias baseline",
    });
  }
  return { edits, updates, conflicts };
}

export function drift(
  options: RunOptions,
  packages: string[],
  plan?: DriftPlan,
) {
  const root = realpathSync(options.root ?? process.cwd());
  const { json, blocked, truncated, skipped } = inventory(
    root,
    options.signal,
    false,
  );
  const checks: Check[] = [];
  const resolve = inheritedSettings(json);
  const targets = [...json, ...blocked].filter((p) =>
    /^(ts|js)config\.json\.doctor\.json$/.test(basename(p)),
  );
  const skip = (target: string, reason: string) =>
    plan?.skipped.push({
      target,
      status: "skipped",
      action: "Sync inherited aliases",
      reason,
    });
  const warn = (pkg: string, target: string, detail: string) =>
    checks.push({
      package: pkg,
      id: pkg + "/aliases/" + hash(target).slice(0, 20),
      status: "warn",
      label: "Preset drift · " + target,
      detail,
    });
  if (truncated || skipped || targets.length > 32) {
    if (targets.length || options.trackAliases) {
      warn(packages[0]!, "project", "Alias inventory incomplete.");
      skip("project", "Incomplete inventory.");
    }
    return checks;
  }
  if (options.trackAliases && plan) {
    const pkg = packages[0]!;
    const files = ["tsconfig.json", "jsconfig.json"]
      .map((name) => join(root, name))
      .filter((f) => json.has(f));
    try {
      if (files.length !== 1) throw Error();
      plan.edits.push(adopt(root, files[0]!, pkg, resolve));
    } catch {
      skip(
        "project",
        "Tracking requires one untracked root config with at least one matching inherited alias.",
      );
    }
    return checks;
  }
  const referenced = removalGuard(root, options.signal);
  for (const path of targets) {
    let pkg = packages[0]!,
      target = "project";
    try {
      const file = path.slice(0, -suffix.length);
      target = local(root, file);
      if (blocked.has(path) || !json.has(file)) throw Error();
      const text = readTarget(path);
      if (!text) throw Error();
      const state = decode(text, target);
      const match = packages.find((n) => state.packages.includes(n));
      if (!match) continue;
      pkg = match;
      const { edits, updates, conflicts } = compare(
        root,
        target,
        text,
        state,
        resolve,
        referenced,
      );
      if (!updates.length && !conflicts.length) continue;
      if (updates.length) plan?.edits.push(...edits);
      const conflict = conflicts.length
        ? "Preserved " + conflicts.join(", ") + "."
        : "";
      if (conflict) skip(target, conflict);
      warn(
        pkg,
        target,
        [updates.join(", "), conflict].filter(Boolean).join(". "),
      );
    } catch {
      const reason =
        "Review the alias baseline, local base URL and preset chain. No automatic change is safe.";
      warn(pkg, target, reason);
      skip(target, reason);
    }
  }
  return checks;
}
