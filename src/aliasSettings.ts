import { lstatSync } from "node:fs";
import { dirname, relative, join, sep, isAbsolute } from "node:path";
import type { Node } from "jsonc-parser";
import { safeKey } from "./aliasState.js";
import { expand, template, type PresetUse } from "./modules.js";
export function local(root: string, path: string) {
  const rel = relative(root, path);
  if (isAbsolute(rel) || rel.length > 512) throw Error();
  let current = root;
  for (const part of rel ? rel.split(sep) : []) {
    if (
      !/^[\w@*-][\w@. *-]*$/.test(part) ||
      /[ .]$/.test(part) ||
      part.toLowerCase() === "node_modules"
    )
      throw Error();
    current = join(current, part);
    if (current.includes("*")) continue;
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error();
  }
  return rel.split(sep).join("/") || ".";
}

// paths replaces the whole inherited table. Never copy only the alias
// seen in a call, drop fallbacks, or redirect ordinary package names.
export function additions(root: string, use: PresetUse) {
  const dir = dirname(use.file);
  const add: Record<string, unknown> = {};
  const base = use.base ?? dir;
  if (base.includes("*") || use.file.includes("*")) throw Error();
  local(root, base);
  if (use.presetBase) add.baseUrl = local(dir, base);
  if (use.paths?.preset) {
    const paths: Record<string, string[]> = {};
    for (const rule of use.paths.rules) {
      const key = rule.exact ? rule.prefix : rule.prefix + "*" + rule.suffix;
      if (!safeKey(key)) throw Error();
      paths[key] = rule.targets.map((t) => {
        const path = template(t)
          ? expand(t, dir)
          : join(use.base ?? use.paths!.dir, t);
        local(root, path);
        const rel = local(base, path);
        if (rel.includes("*") && rule.exact) throw Error();
        return rel === "." ? "." : "./" + rel;
      });
    }
    add.paths = paths;
  }
  if (!Object.keys(add).length || JSON.stringify(add).length > 8192)
    throw Error();
  return add;
}

export function fields(node: Node) {
  if (node.type !== "object") throw Error();
  const map = new Map<string, Node>();
  for (const prop of node.children ?? []) {
    const [key, value] = prop.children ?? [];
    if (!key || !value || map.has(key.value)) throw Error();
    map.set(key.value, value);
  }
  return map;
}
