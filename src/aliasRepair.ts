import { baselineEdit } from "./aliasState.js";
import { realpathSync } from "node:fs";
import { local, fields, additions } from "./aliasSettings.js";
import { parseTree, type ParseError } from "jsonc-parser";
import { callPresets, type PresetUse } from "./modules.js";
import { readTarget, type ConfigEdit, type Repair } from "./repairs.js";
import { scanCalls } from "./source.js";
import { record, providerOwnsSource, type Entry } from "./discover.js";
import type { Report } from "./index.js";

// Insert just inside the existing braces. Leave comments, trailing commas,
// the BOM, and every other original byte untouched.
function plan(root: string, use: PresetUse): ConfigEdit {
  const target = local(root, use.file);
  if (
    !/(^|\/)(ts|js)config\.json$/.test(target) ||
    realpathSync(use.file) !== use.file
  )
    throw Error();
  const before = readTarget(use.file);
  if (!before) throw Error();
  const offset = before.startsWith("\uFEFF") ? 1 : 0;
  const errors: ParseError[] = [];
  const tree = parseTree(before.slice(offset), errors, {
    allowTrailingComma: true,
  });
  if (
    !tree ||
    errors.length ||
    JSON.stringify(Bun.JSONC.parse(before)) !== JSON.stringify(use.document)
  )
    throw Error();
  const options = fields(tree).get("compilerOptions");
  const node = options ?? tree;
  const existing = fields(node);
  const add = additions(root, use);
  if (options && Object.keys(add).some((k) => existing.has(k))) throw Error();
  const insert = options ? add : { compilerOptions: add };
  const pos = offset + node.offset + 1;
  const eol = before.includes("\r\n") ? "\r\n" : "\n";
  const indent = /\n([ \t]+)"/.exec(before)?.[1] ?? "  ";
  const prefix = /^[ \t]*/.exec(
    before.slice(before.lastIndexOf("\n", pos) + 1, pos),
  )![0];
  const multiline = before.includes("\n");
  const text = multiline
    ? JSON.stringify(insert, null, indent)
        .slice(2, -2)
        .split("\n")
        .map((line) => prefix + line)
        .join(eol)
    : JSON.stringify(insert).slice(1, -1);
  const after =
    before.slice(0, pos) +
    (multiline ? eol : "") +
    text +
    (existing.size ? "," : "") +
    (multiline && !/^\s*\n/.test(before.slice(pos))
      ? eol + prefix + (existing.size ? indent : "")
      : "") +
    before.slice(pos);
  if (Buffer.byteLength(after) > 256 * 1024) throw Error();
  const parsed: unknown = Bun.JSONC.parse(after);
  if (!record(parsed) || !record(parsed.compilerOptions)) throw Error();
  for (const [k, v] of Object.entries(add))
    if (JSON.stringify(parsed.compilerOptions[k]) !== JSON.stringify(v))
      throw Error();
  return {
    target,
    action: "Add compilerOptions " + JSON.stringify(add),
    before,
    after,
  };
}

export function aliasRepairs(
  project: string,
  initial: Report,
  entries: Entry[],
  signal?: AbortSignal,
) {
  const root = realpathSync(project);
  const edits: ConfigEdit[] = [];
  const skipped: Repair[] = [];
  const pending = new Map<string, PresetUse>();
  const owners = new Map<string, Set<string>>();
  const selected = entries.filter((e) =>
    initial.checks.some(
      (c) =>
        c.status === "warn" &&
        c.id ===
          e.info.name +
            (providerOwnsSource(e) ? "/provider/preset" : "/source/preset"),
    ),
  );
  if (!selected.length) return { edits, skipped };
  const skip = (target: string, reason: string) =>
    skipped.push({
      target,
      status: "skipped",
      action: "Materialize inherited aliases",
      reason,
    });
  // Provider messages are never trusted as paths or config contents. Match
  // reported calls against an independent scan and their installed manifests.
  const result = scanCalls(
    root,
    (code) => selected.some((e) => code.includes(e.info.name)),
    (call, loc) => {
      const entry = selected.find(
        (e) =>
          call.from === e.info.name || call.from.startsWith(e.info.name + "/"),
      );
      if (!entry) return;
      const prefix =
        entry.info.name +
        (providerOwnsSource(entry) ? "/provider/" : "/source/") +
        loc.id;
      if (
        !initial.checks.some(
          (c) =>
            c.id === prefix ||
            c.id.startsWith(prefix + "/") ||
            c.id.startsWith(prefix + "."),
        )
      )
        return;
      const manifest = entry.manifest;
      for (const slot of Object.values(manifest?.slots ?? {}).slice(0, 64))
        call.factories(slot.configPath);
      if (
        providerOwnsSource(entry) &&
        record(manifest?.settings) &&
        record(manifest.settings.properties)
      )
        for (const key of Object.keys(manifest.settings.properties).slice(
          0,
          64,
        ))
          call.literal(key);
      for (const use of callPresets.get(call) ?? []) {
        pending.set(use.file, use);
        const packages = owners.get(use.file) ?? new Set<string>();
        packages.add(entry.info.name);
        owners.set(use.file, packages);
      }
    },
    signal,
    { followImports: true },
  );
  if (
    result.truncated ||
    result.skipped ||
    !pending.size ||
    pending.size > 32
  ) {
    skip(
      "project",
      "Incomplete or ambiguous alias evidence. Review the config manually.",
    );
    return { edits, skipped };
  }
  for (const use of pending.values()) {
    let target = "project";
    try {
      target = local(root, use.file);
      const edit = plan(root, use);
      const state = baselineEdit(
        root,
        target,
        use.document.extends,
        [...owners.get(use.file)!],
        additions(root, use),
      );
      edits.push(edit, state);
    } catch {
      skip(
        target,
        "Cannot safely preserve the complete alias table. Review paths, overrides and links.",
      );
    }
  }
  return { edits, skipped };
}
