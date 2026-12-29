import { inventory } from "./inventory.js";
import { projectModules, callPresets, type PresetUse } from "./modules.js";
import { relative, sep } from "node:path";
import type { NodePath } from "@babel/traverse";
import { parseSource, traverse } from "./syntax.js";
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
function environmentKey(p: NodePath): string | undefined {
  // Manifest snippets commonly use an empty string fallback. A nonempty
  // fallback might be sufficient by itself and cannot prove a required key.
  if (
    p.isLogicalExpression() &&
    ["??", "||"].includes(p.node.operator) &&
    p.get("right").isStringLiteral({ value: "" })
  )
    p = p.get("left");

  if (!p.isMemberExpression() || p.node.computed) return;
  const obj = p.get("object"),
    prop = p.get("property");
  if (
    !obj.isMemberExpression() ||
    obj.node.computed ||
    !obj.get("property").isIdentifier({ name: "env" }) ||
    !prop.isIdentifier()
  )
    return;
  const base = obj.get("object");
  if (
    base.isIdentifier() &&
    ["Bun", "process"].includes(base.node.name) &&
    !base.scope.getBinding(base.node.name)
  )
    return prop.node.name;
}
// Recognize direct comparisons only. Never evaluate application expressions
// or assume a local variable named process or Bun refers to the runtime.
function productionTest(path: NodePath): boolean | undefined {
  if (!path.isBinaryExpression()) return;
  const { operator } = path.node;
  if (operator !== "===" && operator !== "!==") return;
  const left = path.get("left"),
    right = path.get("right");
  const value =
    environmentKey(left) === "NODE_ENV"
      ? right
      : environmentKey(right) === "NODE_ENV"
        ? left
        : undefined;
  if (!value?.isStringLiteral()) return;
  return (value.node.value === "production") === (operator === "===");
}
function outsideProduction(path: NodePath) {
  for (let depth = 0; depth < 24 && path.parentPath; depth++) {
    const parent: NodePath = path.parentPath;
    if (parent.isIfStatement() || parent.isConditionalExpression()) {
      const expected = productionTest(parent.get("test") as NodePath);
      if (
        expected !== undefined &&
        path.key === (expected ? "alternate" : "consequent")
      )
        return true;
    } else if (parent.isLogicalExpression() && path.key === "right") {
      const expected = productionTest(parent.get("left"));
      if (
        (parent.node.operator === "&&" && expected === false) ||
        (parent.node.operator === "||" && expected === true)
      )
        return true;
    }
    path = parent;
  }
  return false;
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
    if (options && environmentKey(path)) return path;
    if (
      options &&
      path.isIdentifier({ name: "undefined" }) &&
      !path.scope.getBinding("undefined")
    )
      return path;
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
      // Repetition inside a single array does not expose a mutable setup
      // object elsewhere. Each position still contributes to cart demand.
      (options &&
        binding.references !== 1 &&
        !(
          path.parentPath?.isArrayExpression() &&
          binding.referencePaths.length === binding.references &&
          binding.referencePaths.every(
            (ref) => ref.parentPath?.node === path.parentPath?.node,
          )
        ))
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
function rawField(options: NodePath | undefined, key: string): Field {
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
    if (prop.isObjectMethod({ kind: "method" })) return prop;
    return prop.isObjectProperty() ? prop.get("value") : unknown;
  }
  return absent;
}
function field(
  options: NodePath | undefined,
  key: string,
  graph?: Graph,
): Field {
  const item = rawField(options, key);
  return typeof item === "symbol" ? item : (unwrap(item, graph) ?? unknown);
}
function clientBinding(input: Field) {
  let p = input;
  for (let i = 0; i < 16 && typeof p !== "symbol" && p.isIdentifier(); i++) {
    const binding = p.scope.getBinding(p.node.name);
    if (!binding?.constant || binding.constantViolations.length) return;
    if (
      binding.kind === "const" &&
      binding.path.isVariableDeclarator() &&
      binding.path.get("id").isIdentifier()
    ) {
      const init = binding.path.get("init");
      if (init.isIdentifier()) {
        p = init;
        continue;
      }
    }
    return binding;
  }
}
function adapter(input: Field, graph?: Graph): Factory {
  if (typeof input === "symbol") return input;
  const target = resolve(input, graph);
  if (target && "from" in target) return { ...target, asValue: true };
  const p = target ?? input;
  if (literal(p) !== unknown || p.isArrayExpression()) return absent;
  return factory(p, graph);
}
function literal(path: Field) {
  if (typeof path === "symbol") return path;
  if (
    path.isBooleanLiteral() ||
    path.isNumericLiteral() ||
    path.isStringLiteral()
  )
    return path.node.value;
  if (
    path.isIdentifier({ name: "undefined" }) &&
    !path.scope.getBinding("undefined")
  )
    return absent;
  if (path.isNullLiteral()) return null;
  if (path.isUnaryExpression({ operator: "-" })) {
    const arg = path.get("argument");
    if (arg.isNumericLiteral()) return -arg.node.value;
  }
  return unknown;
}
function factory(path: Field, graph?: Graph): Factory {
  if (typeof path === "symbol") return path;
  if (path.isNullLiteral() || literal(path) === absent) return absent;
  if (path.isCallExpression())
    return imported(path.get("callee"), graph) ?? unknown;
  return unknown;
}

export { absent, unknown };
export type Reference = {
  asValue?: boolean;
  from: string;
  name: string;
  /** File containing the package import during project scans. */
  importFile?: string;
};
export type Factory = Reference | typeof absent | typeof unknown;
export type SourceMember = {
  globalInfinity?(key: string): boolean;
  factoryArgument?(
    from: string,
    name: string,
    index: number,
    key?: string,
  ): ReturnType<typeof literal> | undefined;
  returnedField?(method: string, key: string): ReturnType<typeof literal>;
  items?(key: string): SourceMember[] | undefined;
  entries?(key: string): SourceMember[] | undefined;
  list?(key: string): ReturnType<typeof literal>[] | undefined;
  name?: string;
  literal: (key: string) => ReturnType<typeof literal>;
  callback: (key: string) => boolean | typeof unknown | typeof absent;
  object: (key: string) => boolean;
};
function callable(p: Field): boolean | typeof unknown | typeof absent {
  if (typeof p === "symbol") return p;
  if (p.isFunction()) return true;
  return p.isObjectExpression() ||
    p.isArrayExpression() ||
    literal(p) !== unknown
    ? false
    : unknown;
}
// Only follow a single unconditional return, never execute user code.
function returned(p: Field, graph?: Graph) {
  if (typeof p === "symbol" || !p.isFunction() || p.node.generator) return;
  const body = p.get("body");
  if (!body.isBlockStatement()) return unwrap(body, graph);
  const statements = body.get("body"),
    only = statements[0];
  if (statements.length !== 1 || !only?.isReturnStatement()) return;
  const arg = only.get("argument");
  return arg.isExpression() ? unwrap(arg, graph) : undefined;
}
function members(
  input: Field,
  mode: "list" | "registry" | "returned",
  graph?: Graph,
  listLimit = 64,
): SourceMember[] | undefined {
  if (typeof input === "symbol") return;
  let p: NodePath | undefined = input;
  if (mode === "returned") p = returned(p, graph);
  if (!p) return;
  const result: SourceMember[] = [];
  function add(path: NodePath, name?: string) {
    const item = unwrap(path, graph);
    const at = (key: string): Field => {
      if (key === "$self") return item ?? unknown;
      let nested: Field = item ?? unknown;
      for (const part of key.split(".")) {
        if (typeof nested === "symbol") return nested;
        nested = field(nested, part, graph);
      }
      return nested;
    };
    result.push({
      name,
      factoryArgument(from, name, index, key) {
        if (!item?.isCallExpression()) return;
        const ref = factory(item, graph);
        if (typeof ref === "symbol" || ref.from !== from || ref.name !== name)
          return;
        return argumentValue(item.get("arguments"), index, key, graph);
      },
      returnedField(method, key) {
        return outputField(at(method), key, graph);
      },
      literal: (key) => literal(at(key)),
      globalInfinity(key) {
        const p = rawField(item, key);
        return (
          typeof p !== "symbol" &&
          p.isIdentifier({ name: "Infinity" }) &&
          !p.scope.getBinding("Infinity")
        );
      },
      items: (key) => members(at(key), "list", graph),
      entries: (key) => members(at(key), "registry", graph),
      list: (key) =>
        members(at(key), "list", graph)?.map((item) => item.literal("$self")),
      callback: (key) => callable(at(key)),
      object: (key) => {
        const v = at(key);
        return typeof v !== "symbol" && v.isObjectExpression();
      },
    });
  }
  if (mode === "list") {
    if (!p.isArrayExpression() || p.node.elements.length > listLimit) return;
    for (const element of p.get("elements")) {
      if (!element.node || !element.isExpression()) return;
      add(element);
    }
  } else {
    if (!p.isObjectExpression() || p.node.properties.length > 64) return;
    for (const prop of p.get("properties")) {
      if (!prop.isObjectProperty() || prop.node.computed) return;
      const k = prop.node.key;
      if (k.type !== "Identifier" && k.type !== "StringLiteral") return;
      add(prop.get("value"), k.type === "Identifier" ? k.name : k.value);
    }
  }
  return result;
}
function argumentValue(
  args: NodePath[],
  index: number,
  key?: string,
  graph?: Graph,
) {
  if (args.slice(0, index + 1).some((a) => a.isSpreadElement())) return unknown;
  const arg = args[index];
  if (!arg) return absent;
  const p = unwrap(arg, graph);
  if (!p) return unknown;
  let value: Field = p;
  if (key)
    for (const part of key.split(".")) {
      if (typeof value === "symbol") return value;
      value = field(value, part, graph);
    }
  return literal(value);
}
function outputField(input: Field, key: string, graph?: Graph) {
  const p = returned(input, graph);
  if (!p) return unknown;
  if (key === "$self") return literal(p);
  if (literal(p) !== unknown || p.isArrayExpression()) return absent;
  return literal(field(p, key, graph));
}
export type ImportedCall = Reference & {
  argumentOutput?(index: number, key: string): ReturnType<typeof literal>;
  returnLiteral?(key: string): ReturnType<typeof literal>;
  members?(
    key: string,
    mode: "list" | "registry" | "returned",
  ): SourceMember[] | undefined;
  method?: string;

  receiverMembers?(key: string): SourceMember[] | undefined;
  receiverCallback?(key: string): ReturnType<typeof callable>;
  receiverLiteral?(key: string): ReturnType<typeof literal>;
  globalFetch?(key: string): boolean;
  reserialized?(key: string): boolean;
  argumentFactoryLiteral?(
    index: number,
    key: string,
  ): ReturnType<typeof literal>;
  factoryList?(
    index: number,
    from: string,
    name: string,
  ): SourceMember[] | undefined;
  argumentArrayLength?(index: number): number | undefined;
  argumentMembers?(
    index: number,
    key: string,
    mode: "list" | "registry",
  ): SourceMember[] | undefined;
  argumentField?(
    index: number,
    path: string,
  ): {
    literal: ReturnType<typeof literal>;
    callback: ReturnType<typeof callable>;
    returned: ReturnType<typeof literal>;
  };
  argumentLiteral?(index: number, key?: string): ReturnType<typeof literal>;
  argumentCallback?(index: number): boolean | typeof unknown | typeof absent;
  sameBinding?(a: string, b: string): boolean;
  argumentAdapters?(index: number, fields: boolean): Factory[];
  offset: number;
  line: number;
  literal(
    key: string,
  ): string | number | boolean | null | typeof absent | typeof unknown;
  stringList?(key: string): boolean | typeof unknown | typeof absent;
  envKey?(key: string): string | undefined;
  outsideProduction?: boolean;
  invalidOptions?: boolean;
  invalidList?(key: string): boolean;
  distinctMembers?(
    key: string,
    member: string,
    primary: string,
  ): boolean | typeof unknown;
  isArray?(key: string): boolean;
  objectLiteral?(key: string): boolean;
  numericArray?(key: string): boolean | typeof unknown | typeof absent;
  callback?(key: string): boolean | typeof unknown | typeof absent;
  factory(key: string): Factory;
  factories(key: string): Factory[];
  /** A direct helper called with one selection object containing this member. */
  selection?(key: string, member: string): Reference | undefined;
};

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
type ScanOptions = {
  followImports?: boolean;
  optionsArguments?: ReadonlyMap<string, number>;
  methods?: ReadonlySet<string>;
  values?: ReadonlySet<string>;
  argumentValues?: ReadonlySet<string>;
};
function calls(
  file: string,
  code: string,
  onCall: (call: ImportedCall) => void,
  graph?: Graph,
  scan?: ScanOptions,
) {
  const ast = parseSource(file, code);
  graph?.origins.set(ast.program, file);
  function observeValue(init: NodePath, values: ReadonlySet<string>) {
    if (!init.isIdentifier() && !init.isMemberExpression()) return;
    if (graph) graph.uses = new Set();
    const ref = imported(init, graph);
    if (ref && values.has(JSON.stringify([ref.from, ref.name])))
      onCall({
        ...ref,
        asValue: true,
        offset: init.node.start!,
        line: init.node.loc!.start.line,
        literal: () => unknown,
        factory: () => unknown,
        factories: () => [unknown],
      });
  }
  traverse(ast, {
    VariableDeclarator(path) {
      if (!scan?.values?.size) return;
      const init = path.get("init");
      if (init.isExpression()) observeValue(init, scan.values);
    },
    CallExpression(path) {
      if (scan?.argumentValues?.size) {
        const first = path.get("arguments")[0];
        if (first?.isExpression()) observeValue(first, scan.argumentValues);
      }
      if (graph) graph.uses = new Set();
      const callee = path.get("callee");
      let fn = imported(callee, graph);
      let method: string | undefined;
      let receiverOptions: Field = absent;
      let location: NodePath["node"] = path.node;
      if (
        !fn &&
        scan?.methods?.size &&
        callee.isMemberExpression() &&
        !callee.node.computed
      ) {
        const prop = callee.get("property");
        if (!prop.isIdentifier() || !scan.methods.has(prop.node.name)) return;
        let receiver = resolve(callee.get("object"), graph);
        if (receiver && !("from" in receiver) && receiver.isAwaitExpression())
          receiver = resolve(receiver.get("argument"), graph);
        if (!receiver || "from" in receiver || !receiver.isCallExpression())
          return;
        fn = imported(receiver.get("callee"), graph);
        const config = receiver.get("arguments")[0];
        receiverOptions = config
          ? config.isSpreadElement()
            ? unknown
            : (unwrap(config, graph) ?? unknown)
          : absent;
        method = prop.node.name;
        location = prop.node;
      }
      if (!fn) return;
      const args = path.get("arguments");
      const at = method
        ? (scan?.optionsArguments?.get(
            JSON.stringify([fn.from, fn.name, method]),
          ) ?? 0)
        : (scan?.optionsArguments?.get(JSON.stringify([fn.from, fn.name])) ??
          0);
      const first =
        args.slice(0, at + 1).find((p) => p.isSpreadElement()) ?? args[at];
      const options = first && unwrap(first, graph);
      const receiverValue = (key: string): Field => {
        if (key === "$self") return receiverOptions;
        let item: Field = receiverOptions;
        for (const part of key.split(".")) {
          if (typeof item === "symbol") return item;
          item = field(item, part, graph);
        }
        return item;
      };
      const value = (key: string): Field => {
        if (!first) return absent;
        if (!options) return unknown;
        if (key === "$self") return options;
        let item: Field = options;
        for (const part of key.split(".")) {
          if (typeof item === "symbol") return item;
          item = field(item, part, graph);
        }
        return item;
      };
      const call: ImportedCall = {
        ...fn,
        method,
        offset: location.start!,
        line: location.loc!.start.line,
        get outsideProduction() {
          return outsideProduction(path);
        },
        invalidOptions:
          !!options &&
          (options.isArrayExpression() ||
            options.isFunction() ||
            (literal(options) !== unknown && literal(options) !== absent)),
        literal(key) {
          return literal(value(key));
        },
        receiverMembers(key) {
          return members(receiverValue(key), "list", graph);
        },
        receiverCallback(key) {
          return callable(receiverValue(key));
        },
        receiverLiteral(key) {
          return literal(receiverValue(key));
        },
        globalFetch(key) {
          let node = rawField(options, key);
          for (let n = 0; n < 16 && typeof node !== "symbol"; n++) {
            if (node.isMemberExpression() && !node.node.computed) {
              const base = node.get("object");
              return (
                base.isIdentifier({ name: "globalThis" }) &&
                !base.scope.getBinding("globalThis") &&
                node.get("property").isIdentifier({ name: "fetch" })
              );
            }
            if (!node.isIdentifier()) return false;
            const binding = node.scope.getBinding(node.node.name);
            if (!binding) return node.node.name === "fetch";
            if (
              !binding.constant ||
              binding.kind !== "const" ||
              !binding.path.isVariableDeclarator() ||
              !binding.path.get("id").isIdentifier()
            )
              return false;
            const init = binding.path.get("init");
            if (!init.isExpression()) return false;
            node = init;
          }
          return false;
        },
        reserialized(key) {
          const body = value(key);
          if (typeof body === "symbol" || !body.isCallExpression())
            return false;
          const target = body.get("callee");
          if (!target.isMemberExpression() || target.node.computed)
            return false;
          const owner = target.get("object");
          return (
            owner.isIdentifier({ name: "JSON" }) &&
            !owner.scope.getBinding("JSON") &&
            target.get("property").isIdentifier({ name: "stringify" })
          );
        },
        argumentFactoryLiteral(index, key) {
          const arg = args[index];
          if (!arg || args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return unknown;
          const node = resolve(arg, graph);
          if (!node || "from" in node || !node.isCallExpression())
            return unknown;
          const config = node.get("arguments")[0];
          if (!config) return absent;
          const object = unwrap(config, graph);
          return object ? literal(field(object, key, graph)) : unknown;
        },
        factoryList(index, from, name) {
          const arg = args[index];
          if (!arg || args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return;
          const node = resolve(arg, graph);
          if (!node || "from" in node || !node.isCallExpression()) return;
          const ref = imported(node.get("callee"), graph);
          if (!ref || ref.name !== name || ref.from !== from) return;
          const list = node.get("arguments")[0];
          if (!list || !list.isExpression()) return;
          return members(unwrap(list, graph) ?? unknown, "list", graph);
        },
        argumentArrayLength(index) {
          const arg = args[index];
          if (!arg || args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return;
          const value = unwrap(arg, graph);
          if (
            value?.isArrayExpression() &&
            !value.node.elements.some((item) => item?.type === "SpreadElement")
          )
            return value.node.elements.length;
        },
        argumentMembers(index, key, mode) {
          const arg = args[index];
          if (!arg || args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return;
          const options = unwrap(arg, graph);
          return options
            ? members(
                key === "$self" ? options : field(options, key, graph),
                mode,
                graph,
                key === "$self" ? 100 : 64,
              )
            : undefined;
        },
        argumentField(index, key) {
          const arg = args[index];
          let item: Field = args
            .slice(0, index + 1)
            .some((a) => a.isSpreadElement())
            ? unknown
            : arg
              ? (unwrap(arg, graph) ?? unknown)
              : absent;
          for (const part of key.split(".")) {
            if (typeof item === "symbol") break;
            item = field(item, part, graph);
          }
          return {
            literal: literal(item),
            callback: callable(item),
            returned: literal(returned(item, graph) ?? unknown),
          };
        },
        argumentLiteral(index, key) {
          return argumentValue(args, index, key, graph);
        },
        argumentOutput(index, key) {
          if (args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return unknown;
          return outputField(
            args[index] ? (unwrap(args[index]!, graph) ?? unknown) : absent,
            key,
            graph,
          );
        },
        argumentCallback(index) {
          if (args.slice(0, index + 1).some((item) => item.isSpreadElement()))
            return unknown;
          const arg = args[index];
          if (!arg) return absent;
          const value = unwrap(arg, graph);
          if (!value) return unknown;
          if (value.isFunction()) return true;
          return literal(value) !== unknown ||
            value.isObjectExpression() ||
            value.isArrayExpression()
            ? false
            : unknown;
        },
        sameBinding(a, b) {
          const left = clientBinding(rawField(options, a));
          return !!left && left === clientBinding(rawField(options, b));
        },
        argumentAdapters(index, fields) {
          const args = path.get("arguments");
          if (args.slice(0, index + 1).some((a) => a.isSpreadElement()))
            return [unknown];
          const arg = args[index];
          if (!arg) return [absent];
          if (!fields) return [adapter(arg, graph)];
          const map = unwrap(arg, graph);
          if (!map) return [unknown];
          if (!map.isObjectExpression())
            return [
              literal(map) !== unknown || map.isArrayExpression()
                ? absent
                : unknown,
            ];
          const seen = new Set<string>(),
            items: Factory[] = [];
          for (const prop of map.get("properties")) {
            if (
              !prop.isObjectProperty() ||
              prop.node.computed ||
              items.length >= 64
            )
              return [unknown];
            const k = prop.node.key;
            const key =
              k.type === "Identifier"
                ? k.name
                : k.type === "StringLiteral"
                  ? k.value
                  : undefined;
            if (key === undefined || seen.has(key)) return [unknown];
            seen.add(key);
            items.push(adapter(prop.get("value"), graph));
          }
          return items.length ? items : [absent];
        },
        factory: (key) =>
          key === "$self" || key.includes(".")
            ? factory(value(key), graph)
            : adapter(first ? rawField(options, key) : absent, graph),
        envKey(key) {
          const p = value(key);
          return typeof p === "symbol" ? undefined : environmentKey(p);
        },
        distinctMembers(key, member, primary) {
          const list = value(key);
          if (
            typeof list === "symbol" ||
            !list.isArrayExpression() ||
            list.node.elements.length > 64
          )
            return unknown;
          const seen = new Set([clientBinding(rawField(options, primary))]);
          let dynamic = false;
          for (const element of list.get("elements")) {
            if (!element.node) return false;
            if (!element.isExpression()) {
              dynamic = true;
              continue;
            }
            const route = unwrap(element, graph);
            if (!route) {
              dynamic = true;
              continue;
            }
            if (!route.isObjectExpression()) {
              if (literal(route) !== unknown || route.isArrayExpression())
                return false;
              dynamic = true;
              continue;
            }
            const item = rawField(route, member);
            if (adapter(item, graph) === absent) return false;
            const binding = clientBinding(item);
            if (binding && seen.has(binding)) return false;
            if (binding) seen.add(binding);
            if (adapter(item, graph) === unknown) dynamic = true;
          }
          return dynamic ? unknown : true;
        },
        invalidList(key) {
          const item = value(key);
          return (
            typeof item !== "symbol" &&
            (item.isObjectExpression() ||
              item.isFunction() ||
              (literal(item) !== unknown && literal(item) !== absent))
          );
        },
        objectLiteral(key) {
          const p = value(key);
          return typeof p !== "symbol" && p.isObjectExpression();
        },
        numericArray(key) {
          let p: Field = options ?? unknown;
          for (const part of key.split(".")) {
            if (typeof p === "symbol") return p;
            p = field(p, part, graph);
          }
          if (typeof p === "symbol") return p;
          if (!p.isArrayExpression())
            return literal(p) === unknown ? unknown : false;
          const values = p.get("elements");
          if (!values.length) return false;
          if (values.length > 4096) return unknown;
          let dynamic = false;
          for (const element of values) {
            if (!element.node) return false;
            const v = literal(element as NodePath);
            if (v === unknown) dynamic = true;
            else if (typeof v !== "number" || !Number.isFinite(v)) return false;
          }
          return dynamic ? unknown : true;
        },
        isArray(key) {
          const p = value(key);
          return typeof p !== "symbol" && p.isArrayExpression();
        },
        returnLiteral(key) {
          return literal(returned(value(key), graph) ?? unknown);
        },
        members(key, mode) {
          return members(value(key), mode, graph);
        },
        callback(key) {
          return callable(value(key));
        },
        stringList(key) {
          const p = value(key);
          if (typeof p === "symbol") return p;
          if (!p.isArrayExpression())
            return literal(p) === unknown ? unknown : false;
          if (p.node.elements.length > 64) return unknown;
          let valid = false,
            dynamic = false;
          for (const e of p.get("elements")) {
            const v = e.isExpression()
              ? literal(unwrap(e, graph) ?? unknown)
              : unknown;
            if (v === unknown) dynamic = true;
            else if (typeof v === "string" && v.trim()) valid = true;
          }
          return valid ? true : dynamic ? unknown : false;
        },
        selection(key, member) {
          const item = value(key);
          if (typeof item === "symbol" || !item.isCallExpression()) return;
          const args = item.get("arguments");
          if (args.length !== 1 || !args[0]?.isExpression()) return;
          const option = field(unwrap(args[0], graph), member, graph);
          if (typeof option === "symbol" || !option.isObjectExpression())
            return;
          return imported(item.get("callee"), graph);
        },
        factories(key) {
          const item = value(key);
          if (typeof item === "symbol" || !item.isArrayExpression())
            return [call.factory(key)];
          if (item.node.elements.length > 64) return [unknown];
          return item
            .get("elements")
            .map((e) => (e.isExpression() ? adapter(e, graph) : unknown));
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
  scan?: ScanOptions,
) {
  calls(file, code, onCall, undefined, scan);
}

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
  options: ScanOptions = {},
) {
  const { files, json, blocked, ...coverage } = inventory(root, signal);
  let { truncated, skipped } = coverage;
  let configIssues = 0;
  let presetWarning: string | undefined;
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
        options,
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
