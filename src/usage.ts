import type { NodePath } from "@babel/traverse";
import { inventory } from "./inventory.js";

// Track a guaranteed prefix even if the rest of a specifier is supplied
// at runtime. Never evaluate application code or assume a mutable binding.
type Part = { text: string; complete: boolean };
const unknown: Part = { text: "", complete: false };
function specifier(input: NodePath) {
  let budget = 128;
  function read(p: NodePath, depth = 0): Part {
    if (--budget < 0 || depth > 24) return unknown;
    const child = (node: NodePath) => read(node, depth + 1);
    if (p.isStringLiteral()) return { text: p.node.value, complete: true };
    if (
      p.isTSAsExpression() ||
      p.isTSSatisfiesExpression() ||
      p.isTSNonNullExpression() ||
      p.isTSTypeAssertion()
    )
      return child(p.get("expression") as NodePath);
    if (p.isIdentifier()) {
      const b = p.scope.getBinding(p.node.name);
      if (
        b?.constant &&
        b.kind === "const" &&
        b.path.isVariableDeclarator() &&
        b.path.get("id").isIdentifier()
      ) {
        const init = b.path.get("init");
        if (init.isExpression()) return child(init);
      }
    }
    if (p.isBinaryExpression({ operator: "+" })) {
      const left = child(p.get("left") as NodePath);
      if (!left.complete) return left;
      const right = child(p.get("right"));
      return { text: left.text + right.text, complete: right.complete };
    }
    if (p.isTemplateLiteral()) {
      const expressions = p.get("expressions");
      let text = "";
      for (const [i, quasi] of p.node.quasis.entries()) {
        if (quasi.value.cooked == null) return unknown;
        text += quasi.value.cooked;
        const expression = expressions[i];
        if (!expression) break;
        const part = child(expression);
        text += part.text;
        if (!part.complete) return { text, complete: false };
      }
      return { text, complete: true };
    }
    return unknown;
  }
  return read(input);
}

// One bounded scan for every pending removal in a run. A missing or
// unsupported source, or an unbounded loader, vetoes automatic removal.
function scan(root: string, signal?: AbortSignal) {
  const {
    parseSource,
    traverse,
  }: typeof import("./syntax.js") = require("./syntax.js");
  const source = inventory(root, signal, "removals");
  if (source.truncated || source.skipped) return;
  const imports: Part[] = [];
  let bytes = 0;
  function add(part: Part) {
    if ((bytes += part.text.length) > 4 * 1024 * 1024) throw Error();
    if (!part.text || imports.length >= 50000) throw Error();
    imports.push(part);
  }
  for (const [file, code] of source.files) {
    if (signal?.aborted) return;
    traverse(parseSource(file, code), {
      ImportDeclaration(p) {
        add({ text: p.node.source.value, complete: true });
      },
      ExportNamedDeclaration(p) {
        if (p.node.source) add({ text: p.node.source.value, complete: true });
      },
      ExportAllDeclaration(p) {
        add({ text: p.node.source.value, complete: true });
      },
      TSImportType(p) {
        add({ text: p.node.argument.value, complete: true });
      },
      TSExternalModuleReference(p) {
        add({ text: p.node.expression.value, complete: true });
      },
      "CallExpression|OptionalCallExpression"(p) {
        if (!p.isCallExpression() && !p.isOptionalCallExpression()) return;
        const callee = p.get("callee") as NodePath;
        if (
          !callee.isImport() &&
          !callee.isIdentifier({ name: "require" }) &&
          !callee.matchesPattern("require.resolve") &&
          !callee.matchesPattern("module.require") &&
          !callee.matchesPattern("Bun.resolve") &&
          !callee.matchesPattern("Bun.resolveSync") &&
          !(
            callee.isMemberExpression() &&
            callee.get("object").isMetaProperty() &&
            callee.get("property").isIdentifier({ name: "resolve" })
          )
        )
          return;
        const arg = (p.get("arguments") as NodePath[])[0];
        add(arg ? specifier(arg) : unknown);
      },
    });
  }
  return { imports, files: source.files };
}
export function removalGuard(root: string, signal?: AbortSignal) {
  let result: ReturnType<typeof scan>,
    scanned = false,
    work = 0;
  return (key: string) => {
    if (!scanned) {
      scanned = true;
      try {
        result = scan(root, signal);
      } catch {
        return true;
      }
    }
    if (!result) return true;
    const prefix = key.split("*")[0]!;
    for (const { text, complete } of result.imports) {
      if (text.startsWith(prefix) || (!complete && prefix.startsWith(text)))
        return true;
    }
    // Keep the original fallback for project-specific loading helpers.
    for (const code of result.files.values()) {
      work += code.length;
      if (work > 128 * 1024 * 1024 || code.includes(prefix)) return true;
    }
    return false;
  };
}
