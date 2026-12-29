// Run after building Doctor. Only execute the reviewed, integrity-pinned
// provider. No consumer code, lifecycle scripts, or package entry points run.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runDiagnostics } from "../dist/index.js";
import releases from "../docs/provider-releases.json" with { type: "json" };
import cases from "./provider-cases.json" with { type: "json" };

const selected = process.argv.slice(2);
const targets = [...Object.keys(cases), "renown"];
for (const name of selected) assert(targets.includes(name), name);
for (const name of selected.length ? selected : targets) {
  const pkg = "@absolutejs/" + name;
  const { version, integrity } = releases[name];
  const root = mkdtempSync(join(tmpdir(), "doctor-provider-"));
  try {
    const dir = join(root, "node_modules", pkg);
    const file = name + "-" + version + ".tgz";
    const archive = join(root, file);
    const bytes = process.env.PROVIDER_PACKS
      ? readFileSync(join(process.env.PROVIDER_PACKS, file))
      : execFileSync(
          "curl",
          [
            "-fsS",
            "--retry",
            "3",
            "--max-time",
            "120",
            "https://registry.npmjs.org/" + pkg + "/-/" + file,
          ],
          { maxBuffer: 96 * 1024 * 1024 },
        );
    assert.equal(
      "sha512-" + createHash("sha512").update(bytes).digest("base64"),
      integrity,
      pkg,
    );
    writeFileSync(archive, bytes);
    const copy = (path) => {
      assert(
        /^(package\.json|diagnostics\.mjs|(?:dist\/)?manifest\.json|dist\/cli\.mjs)$/.test(
          path,
        ),
        path,
      );
      const contents = execFileSync(
        "tar",
        ["-xOzf", archive, "package/" + path],
        { maxBuffer: 32 * 1024 * 1024 },
      );
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), contents);
      return contents;
    };
    const meta = JSON.parse(copy("package.json"));
    assert.equal(meta.name, pkg);
    assert.equal(meta.version, version);
    assert.equal(meta.absolutejs.doctorContract, 1);
    assert.equal(meta.exports["./diagnostics"], "./diagnostics.mjs");
    copy("diagnostics.mjs");
    copy(meta.exports["./manifest.json"].replace(/^\.\//, ""));
    if (name === "renown") copy("dist/cli.mjs");
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ private: true, dependencies: { [pkg]: version } }),
    );
    const { code, statuses } = cases[name] ?? { code: "", statuses: ["ok"] };
    writeFileSync(
      join(root, "index.ts"),
      code + ";throw Error('NEVER_EXECUTE')",
    );
    const verify = async (expected) => {
      const report = await runDiagnostics({
        root,
        packages: [pkg],
        envKeys: [],
        timeoutMs: 30000,
      });
      const own = report.checks.filter((c) =>
        c.id.startsWith(pkg + "/provider/"),
      );
      assert(!JSON.stringify(report).includes("PRIVATE_MARKER"), pkg);
      assert.deepEqual(
        own.map((c) => c.status),
        expected,
        pkg,
      );
    };
    await verify(statuses);
    if (name === "renown") {
      rmSync(join(dir, "dist/cli.mjs"));
      await verify(["fail"]);
    } else assert(statuses.includes("fail"), pkg);
    console.log(pkg, version, "provider passed");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
