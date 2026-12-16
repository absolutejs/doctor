import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { projectModules, callPresets, type PresetUse } from "./modules.js";
import { join, relative, sep } from "node:path";
import { parse } from "@babel/parser";
import type { NodePath } from "@babel/traverse";
// Babel exposes its visitor as a CommonJS default in the packed Bun build.
const {
  default: traverse,
}: typeof import("@babel/traverse") = require("@babel/traverse");

// An edge is only followed through an explicit ESM binding. The graph owns
// the file list, so even a malicious import cannot trigger a filesystem read.
type Target = NodePath | Reference | undefined;
type Exports = Map<string, NodePath | Reference>;
type Graph = {
  uses: Set<PresetUse>;
  origins: WeakMap<object, string>;
  lookup(file: string, from: string, name: string): Target;
};
function origin(path: NodePath, graph?: Graph) {
  return graph?.origins.get(path.scope.getProgramParent().block);
}
function resolve(input: NodePath, graph?: Graph, options = false): Target {
  let path = input;
  for (let depth = 0; depth < 24; depth++) {
    if (
      path.isTSAsExpression() ||
      path.isTSSatisfiesExpression() ||
      path.isTSNonNullExpression() ||
      path.isTSTypeAssertion()
    ) {
      path = path.get("expression") as NodePath;
      continue;
    }
    let member: string | undefined;
    if (path.isMemberExpression() && !path.node.computed) {
      const key = path.get("property");
      if (!key.isIdentifier()) return;
      member = key.node.name;
      path = path.get("object");
    }
    if (!path.isIdentifier()) return member ? undefined : path;
    const binding = path.scope.getBinding(path.node.name);
    if (
      !binding ||
      binding.constantViolations.length ||
      (options && binding.references !== 1)
    )
      return;
    const spec = binding.path;
    if (
      !member &&
      binding.constant &&
      binding.kind === "const" &&
      spec.isVariableDeclarator() &&
      spec.get("id").isIdentifier()
    ) {
      const init = spec.get("init");
      if (!init.isExpression()) return;
      path = init;
      continue;
    }
    if (
      !spec.parentPath?.isImportDeclaration() ||
      spec.parentPath.node.importKind === "type"
    )
      return;
    const from = spec.parentPath.node.source.value;
    let name: string;
    if (member && spec.isImportNamespaceSpecifier()) name = member;
    else if (
      !member &&
      spec.isImportSpecifier() &&
      spec.node.importKind !== "type"
    ) {
      const key = spec.node.imported;
      name = key.type === "Identifier" ? key.name : key.value;
    } else if (!member && spec.isImportDefaultSpecifier()) name = "default";
    else return;
    const file = origin(spec, graph);
    if (!file || !graph)
      return name === "default"
        ? undefined
        : { from, name, ...(file ? { importFile: file } : {}) };
    const target = graph.lookup(file, from, name);
    if (!target || "from" in target) return target;
    path = target;
  }
}
function unwrap(path: NodePath, graph?: Graph) {
  const resolved = resolve(path, graph, true);
  return resolved && !("from" in resolved) ? resolved : undefined;
}
function imported(input: NodePath, graph?: Graph) {
  const target = resolve(input, graph);
  if (target && "from" in target) return target;
}
const unknown = Symbol("unknown");
const absent = Symbol("absent");
type Field = NodePath | typeof unknown | typeof absent;
function field(
  options: NodePath | undefined,
  key: string,
  graph?: Graph,
): Field {
  if (!options?.isObjectExpression()) return unknown;
  for (const prop of options.get("properties").reverse()) {
    if (prop.node.type === "SpreadElement" || prop.node.computed)
      return unknown;
    const k = prop.node.key;
    if (
      (k.type === "Identifier"
        ? k.name
        : k.type === "StringLiteral"
          ? k.value
          : null) !== key
    )
      continue;
    return prop.isObjectProperty()
      ? (unwrap(prop.get("value"), graph) ?? unknown)
      : unknown;
  }
  return absent;
}
function literal(path: Field) {
  if (typeof path === "symbol") return path;
  if (
    path.isBooleanLiteral() ||
    path.isNumericLiteral() ||
    path.isStringLiteral()
  )
    return path.node.value;
  if (path.isNullLiteral()) return null;
  if (path.isUnaryExpression({ operator: "-" })) {
    const arg = path.get("argument");
    if (arg.isNumericLiteral()) return -arg.node.value;
  }
  return unknown;
}
function factory(path: Field, graph?: Graph): Factory {
  if (typeof path === "symbol") return path;
  if (path.isNullLiteral()) return absent;
  if (path.isCallExpression())
    return imported(path.get("callee"), graph) ?? unknown;
  return unknown;
}

export { absent, unknown };
export type Reference = {
  from: string;
  name: string;
  /** File containing the package import during project scans. */
  importFile?: string;
};
export type Factory = Reference | typeof absent | typeof unknown;
export type ImportedCall = Reference & {
  offset: number;
  line: number;
  literal(
    key: string,
  ): string | number | boolean | null | typeof absent | typeof unknown;
  factory(key: string): Factory;
  factories(key: string): Factory[];
};
function parseSource(file: string, code: string) {
  return parse(code, {
    sourceType: "unambiguous",
    plugins: [
      "typescript",
      "decorators-legacy",
      ...(/\.[cm]?ts$/.test(file) ? [] : ["jsx" as const]),
    ],
  });
}
function moduleExports(file: string, code: string, graph: Graph): Exports {
  const names: Exports = new Map();
  traverse(parseSource(file, code), {
    Program(program) {
      graph.origins.set(program.node, file);
      for (const item of program.get("body")) {
        if (item.isExportDefaultDeclaration()) {
          const value = item.get("declaration");
          if (value.isExpression()) names.set("default", value);
        }
        if (!item.isExportNamedDeclaration() || item.node.exportKind === "type")
          continue;
        const decl = item.get("declaration");
        if (decl.isVariableDeclaration({ kind: "const" })) {
          for (const entry of decl.get("declarations")) {
            const id = entry.get("id");
            if (id.isIdentifier()) names.set(id.node.name, id);
          }
        }
        for (const spec of item.get("specifiers")) {
          if (!spec.isExportSpecifier() || spec.node.exportKind === "type")
            continue;
          const out = spec.node.exported;
          const name = out.type === "Identifier" ? out.name : out.value;
          const from = item.node.source?.value;
          names.set(
            name,
            from !== undefined
              ? { from, name: spec.node.local.name, importFile: file }
              : spec.get("local"),
          );
        }
      }
      program.stop();
    },
  });
  return names;
}
function moduleGraph(
  files: Map<string, string>,
  locate: ReturnType<typeof projectModules>,
  inherited: () => void,
  incomplete: () => void,
  signal?: AbortSignal,
): Graph {
  // Babel paths retain their entire syntax tree. Bound both resident source
  // and total parsing work, even on high fan-out or cyclic barrel graphs.
  const cache = new Map<string, Exports>();
  let lookups = 0;
  let resident = 0,
    parsed = 0;
  const graph: Graph = {
    uses: new Set(),
    origins: new WeakMap(),
    lookup(file, from, name) {
      for (let hop = 0; hop < 16; hop++) {
        if (signal?.aborted) return;
        if (++lookups > 100000) {
          incomplete();
          return;
        }
        const next = locate(file, from, (use) => {
          graph.uses.add(use);
          inherited();
        });
        if (next === null)
          return name === "default"
            ? undefined
            : { name, from, importFile: file };
        if (!next) return;
        let names = cache.get(next);
        if (!names) {
          const code = files.get(next)!;
          if ((parsed += Buffer.byteLength(code)) > 8 * 1024 * 1024) {
            incomplete();
            return;
          }
          resident += code.length;
          while (cache.size && (resident > 512 * 1024 || cache.size >= 64)) {
            const oldest = cache.keys().next().value!;
            resident -= files.get(oldest)!.length;
            cache.delete(oldest);
          }
          try {
            names = moduleExports(next, code, graph);
          } catch {
            names = new Map();
            incomplete();
          }
          cache.set(next, names);
        }
        const value = names.get(name);
        if (!value || !("from" in value)) return value;

        file = next;
        from = value.from;
        name = value.name;
      }
    },
  };
  return graph;
}
function calls(
  file: string,
  code: string,
  onCall: (call: ImportedCall) => void,
  graph?: Graph,
) {
  const ast = parseSource(file, code);
  graph?.origins.set(ast.program, file);
  traverse(ast, {
    CallExpression(path) {
      if (graph) graph.uses = new Set();
      const fn = imported(path.get("callee"), graph);
      if (!fn) return;
      const first = path.get("arguments")[0];
      const options = first && unwrap(first, graph);
      const value = (key: string): Field =>
        !first
          ? absent
          : !options
            ? unknown
            : key === "$self"
              ? options
              : field(options, key, graph);
      const call: ImportedCall = {
        ...fn,
        offset: path.node.start!,
        line: path.node.loc!.start.line,
        literal: (key) => literal(field(options, key, graph)),
        factory: (key) => factory(value(key), graph),
        factories(key) {
          const item = value(key);
          if (typeof item === "symbol" || !item.isArrayExpression())
            return [factory(item, graph)];
          return item
            .get("elements")
            .map((e) =>
              e.isExpression()
                ? factory(unwrap(e, graph) ?? unknown, graph)
                : unknown,
            );
        },
      };
      if (graph) callPresets.set(call, graph.uses);
      onCall(call);
    },
  });
}
export function visitCalls(
  file: string,
  code: string,
  onCall: (call: ImportedCall) => void,
) {
  calls(file, code, onCall);
}

const ignored = new Set([
  "node_modules",
  "target",
  "dist",
  "build",
  "coverage",
  "test",
  "tests",
  "__tests__",
  "fixtures",
  "vendor",
]);
export type SourceLocation = {
  file: string;
  path: string;
  line: number;
  id: string;
  label: string;
};
export function scanCalls(
  root: string,
  matches: (code: string) => boolean,
  visit: (call: ImportedCall, location: SourceLocation) => boolean | void,
  signal?: AbortSignal,
  options: { followImports?: boolean } = {},
) {
  const files = new Map<string, string>();
  const json = new Set<string>(),
    blocked = new Set<string>();
  let truncated = false;
  let configIssues = 0;
  let presetWarning: string | undefined;
  const directories = [root];
  let entries = 0,
    bytes = 0,
    skipped = 0;
  walk: for (const dir of directories) {
    let children;
    try {
      children = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    } catch {
      skipped++;
      continue;
    }
    for (const entry of children) {
      if (signal?.aborted)
        return { skipped, truncated: true, configIssues, presetWarning };
      if (++entries > 50000) {
        truncated = true;
        break walk;
      }
      const name = entry.name;
      const file = join(dir, name);
      if (
        name.startsWith(".") ||
        entry.isSymbolicLink() ||
        (entry.isDirectory() && ignored.has(name))
      ) {
        blocked.add(file);
        continue;
      }
      if (entry.isFile() && name.endsWith(".json")) {
        json.add(file);
        continue;
      }
      if (entry.isDirectory()) {
        directories.push(file);
        continue;
      }
      if (!entry.isFile() || !/\.[cm]?[jt]sx?$/.test(name)) continue;
      if (/\.(test|spec|d)\.[cm]?[jt]sx?$/.test(name)) {
        blocked.add(file);
        continue;
      }
      let code: string;
      try {
        const stat = lstatSync(file);
        if (!stat.isFile() || stat.size > 1024 * 1024) {
          blocked.add(file);
          skipped++;
          continue;
        }
        if ((bytes += stat.size) > 32 * 1024 * 1024) {
          truncated = true;
          break walk;
        }
        code = readFileSync(file, "utf8");
      } catch {
        blocked.add(file);
        skipped++;
        continue;
      }
      files.set(file, code);
    }
  }
  const locate = projectModules(
    root,
    files,
    json,
    blocked,
    () => {
      truncated = true;
    },
    () => {
      configIssues++;
      truncated = true;
    },
  );
  // A file can call a re-export without naming the package. Work backwards
  // from matching modules. This lexical prefilter never establishes evidence.
  const selected = new Set<string>();
  const users = new Map<string, string[]>();
  let edges = 0;
  for (const [file, code] of files) {
    if (signal?.aborted)
      return { skipped, truncated: true, configIssues, presetWarning };
    if (matches(code)) selected.add(file);
    else if (options.followImports) {
      for (const match of code.matchAll(
        /\bfrom\s*["']([^"'\r\n]{1,512})["']/g,
      )) {
        if (++edges > 100000) {
          truncated = true;
          break;
        }
        const dep = locate(file, match[1]!);
        if (!dep) continue;
        const list = users.get(dep) ?? [];
        list.push(file);
        users.set(dep, list);
      }
    }
  }
  for (const file of selected)
    for (const user of users.get(file) ?? []) selected.add(user);
  const graph = options.followImports
    ? moduleGraph(
        files,
        locate,
        () => {
          presetWarning =
            "The scan followed a TypeScript alias inherited from a package preset. Verify it in Bun. If resolution fails, preview local aliases with a package selector and --fix --dry-run.";
        },
        () => {
          truncated = true;
        },
        signal,
      )
    : undefined;
  for (const [file, code] of files) {
    if (signal?.aborted)
      return { skipped, truncated: true, configIssues, presetWarning };
    if (!selected.has(file)) continue;
    const path = relative(root, file).split(sep).join("/");
    const safe = path.replace(
      /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g,
      "?",
    );
    const stop = Symbol();
    let callbackError = false;
    try {
      calls(
        file,
        code,
        (call) => {
          if (signal?.aborted) throw stop;
          const id =
            "call." +
            Bun.SHA256.hash(path + "#" + call.offset, "hex").slice(0, 20);
          callbackError = true;
          const keepGoing = visit(call, {
            file,
            path: safe,
            id,
            line: call.line,
            label: safe.slice(-80) + ":" + call.line,
          });
          callbackError = false;
          if (keepGoing === false) throw stop;
        },
        graph,
      );
    } catch (e) {
      if (e === stop)
        return { skipped, truncated: true, configIssues, presetWarning };
      if (callbackError) throw e;
      skipped++;
    }
  }
  return { skipped, truncated, configIssues, presetWarning };
}
