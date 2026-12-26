import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
// Read inert declarations only. The archive extractor checks each census digest.
const base = process.argv[2];
if (!base)
  throw Error(
    "Pass the verified package directory from integrationArchives.py",
  );
const data = [];
for (const { name, version } of JSON.parse(
  fs.readFileSync(base + "/pins.json"),
)) {
  const pkg = name.slice(12),
    dir = base + "/" + pkg,
    info = JSON.parse(fs.readFileSync(dir + "/package.json"));
  if (info.version !== version) throw Error(pkg);
  const entries = [],
    unresolved = [];
  for (const [sub, value] of Object.entries(
    info.exports ?? { ".": { types: info.types } },
  )) {
    if (sub.startsWith("./manifest")) continue;
    const types =
      value?.types ??
      value?.import?.types ??
      (sub === "." ? info.types : undefined);
    if (
      typeof types !== "string" ||
      !path.resolve(dir, types).startsWith(path.resolve(dir) + path.sep) ||
      !fs.existsSync(path.join(dir, types))
    ) {
      unresolved.push(sub);
      continue;
    }
    entries.push([sub, path.join(dir, types)]);
  }
  const options = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
    noLib: true,
    types: [],
    skipLibCheck: true,
  };
  const host = ts.createCompilerHost(options);
  const inside = (file) =>
    path.resolve(file).startsWith(path.resolve(dir) + path.sep);
  host.fileExists = (file) => inside(file) && ts.sys.fileExists(file);
  host.readFile = (file) => (inside(file) ? ts.sys.readFile(file) : undefined);
  const program = ts.createProgram(
    entries.map((e) => e[1]),
    options,
    host,
  );
  const checker = program.getTypeChecker();
  const apis = {};
  for (const [sub, file] of entries) {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) {
      unresolved.push(sub);
      continue;
    }
    apis[sub] = checker
      .getExportsOfModule(module)
      .filter((sym) => {
        const target =
          sym.flags & ts.SymbolFlags.Alias
            ? checker.getAliasedSymbol(sym)
            : sym;
        if (!(target.flags & ts.SymbolFlags.Value)) return false;
        const type = checker.getTypeOfSymbolAtLocation(target, source);
        return (
          type.getCallSignatures().length ||
          type.getConstructSignatures().length
        );
      })
      .map((s) => s.name)
      .sort();
  }
  data.push({ pkg, version, apis, unresolved });
}
fs.writeFileSync(
  "docs/integration-exports.json",
  JSON.stringify(data, null, 2) + "\n",
);
