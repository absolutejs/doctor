import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "@babel/parser";
import type { NodePath } from "@babel/traverse";
// Babel exposes its visitor as a CommonJS default in the packed Bun build.
const {
  default: traverse,
}: typeof import("@babel/traverse") = require("@babel/traverse");

// Only follow immutable, same-file bindings. Never evaluate application code.
function unwrap(path: NodePath, options = false): NodePath {
  for (let depth = 0; depth < 16; depth++) {
    if (
      path.isTSAsExpression() ||
      path.isTSSatisfiesExpression() ||
      path.isTSNonNullExpression() ||
      path.isTSTypeAssertion()
    ) {
      path = path.get("expression") as NodePath;
      continue;
    }
    if (!path.isIdentifier()) break;
    const binding = path.scope.getBinding(path.node.name);
    if (
      !binding?.constant ||
      binding.kind !== "const" ||
      !binding.path.isVariableDeclarator() ||
      !binding.path.get("id").isIdentifier() ||
      (options && binding.references !== 1)
    )
      break;
    const init = binding.path.get("init");
    if (!init.isExpression()) break;
    path = init;
  }
  return path;
}
function imported(input: NodePath) {
  let path = unwrap(input);
  let member: string | undefined;
  if (path.isMemberExpression() && !path.node.computed) {
    const key = path.get("property");
    if (!key.isIdentifier()) return;
    member = key.node.name;
    path = path.get("object");
  }
  if (!path.isIdentifier()) return;
  // Babel marks named imports as nonconstant even without a reassignment.
  const binding = path.scope.getBinding(path.node.name);
  if (!binding || binding.constantViolations.length) return;
  const spec = binding.path;
  if (
    !spec ||
    !spec.parentPath?.isImportDeclaration() ||
    spec.parentPath.node.importKind === "type"
  )
    return;
  const from = spec.parentPath.node.source.value;
  if (member && spec.isImportNamespaceSpecifier())
    return { from, name: member };
  if (member || !spec.isImportSpecifier() || spec.node.importKind === "type")
    return;
  const key = spec.node.imported;
  return { from, name: key.type === "Identifier" ? key.name : key.value };
}
const unknown = Symbol("unknown");
const absent = Symbol("absent");
type Field = NodePath | typeof unknown | typeof absent;
function field(options: NodePath | undefined, key: string): Field {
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
    return prop.isObjectProperty() ? unwrap(prop.get("value"), true) : unknown;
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
function factory(path: Field): Factory {
  if (typeof path === "symbol") return path;
  if (path.isNullLiteral()) return absent;
  if (path.isCallExpression()) return imported(path.get("callee")) ?? unknown;
  return unknown;
}

export { absent, unknown };
export type Reference = { from: string; name: string };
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
function calls(
  file: string,
  code: string,
  onCall: (call: ImportedCall) => void,
) {
  const ast = parse(code, {
    sourceType: "unambiguous",
    plugins: [
      "typescript",
      "decorators-legacy",
      ...(/\.[cm]?ts$/.test(file) ? [] : ["jsx" as const]),
    ],
  });
  traverse(ast, {
    CallExpression(path) {
      const fn = imported(path.get("callee"));
      if (!fn) return;
      const first = path.get("arguments")[0];
      const options = first && unwrap(first, true);
      const value = (key: string): Field =>
        !options ? absent : key === "$self" ? options : field(options, key);
      onCall({
        ...fn,
        offset: path.node.start!,
        line: path.node.loc!.start.line,
        literal: (key) => literal(field(options, key)),
        factory: (key) => factory(value(key)),
        factories(key) {
          const item = value(key);
          if (typeof item === "symbol" || !item.isArrayExpression())
            return [factory(item)];
          return item
            .get("elements")
            .map((e) =>
              e.isExpression() ? factory(unwrap(e, true)) : unknown,
            );
        },
      });
    },
  });
}
export { calls as visitCalls };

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
) {
  const directories = [root];
  let entries = 0,
    bytes = 0,
    skipped = 0;
  for (const dir of directories) {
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
      if (++entries > 50000 || signal?.aborted)
        return { skipped, truncated: true };
      const name = entry.name;
      if (name.startsWith(".")) continue;
      const file = join(dir, name);
      if (entry.isDirectory()) {
        if (!ignored.has(name)) directories.push(file);
        continue;
      }
      if (
        !entry.isFile() ||
        !/\.[cm]?[jt]sx?$/.test(name) ||
        /\.(test|spec|d)\.[cm]?[jt]sx?$/.test(name)
      )
        continue;
      let code: string;
      try {
        const stat = lstatSync(file);
        if (!stat.isFile() || stat.size > 1024 * 1024) {
          skipped++;
          continue;
        }
        if ((bytes += stat.size) > 32 * 1024 * 1024)
          return { skipped, truncated: true };
        code = readFileSync(file, "utf8");
      } catch {
        skipped++;
        continue;
      }
      if (!matches(code)) continue;
      const path = relative(root, file).split(sep).join("/");
      const safe = path.replace(
        /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g,
        "?",
      );
      const stop = Symbol();
      let callbackError = false;
      try {
        calls(file, code, (call) => {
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
        });
      } catch (e) {
        if (e === stop) return { skipped, truncated: true };
        if (callbackError) throw e;
        skipped++;
      }
    }
  }
  return { skipped, truncated: false };
}
