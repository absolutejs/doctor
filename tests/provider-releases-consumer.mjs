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
import audits from "../docs/completeness.json" with { type: "json" };
import cases from "./provider-cases.json" with { type: "json" };

import { interactions, rejectedFields } from "./provider-fields.mjs";
import installations from "./provider-installations.json" with { type: "json" };
const selected = process.argv.slice(2);
const targets = [...Object.keys(cases), ...Object.keys(installations)];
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
        /^(package\.json|diagnostics\.mjs|(?:dist\/)?manifest\.json|dist\/cli\.mjs|bin\/bvm\.js|src\/(?:worker\.mjs|(?:cli|cache|generate|native|codegen|serialize)\.ts))$/.test(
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
    const source = copy("diagnostics.mjs");
    const audit = audits.find((a) => a.pin.startsWith(name + "@"));
    if (audit?.guide === "census-providers.md") {
      assert.equal(meta.absolutejs.doctorHostChecks, true, pkg);
      assert(source.includes("function " + audit.functionName + "("), pkg);
    }
    copy(meta.exports["./manifest.json"].replace(/^\.\//, ""));
    const files = installations[name];
    for (const path of files ?? []) copy(path);
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ private: true, dependencies: { [pkg]: version } }),
    );
    const verify = async (expected, production = false) => {
      const report = await runDiagnostics({
        root,
        packages: [pkg],
        production,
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
      return own;
    };
    const fixture = cases[name];
    if (files) {
      await verify(["ok"]);
      rmSync(join(dir, files[0]));
      await verify(["fail"]);
    } else {
      // Keep each independent batch below the provider's 48-finding cap.
      for (const { code, statuses, production = false } of [
        fixture,
        ...(fixture.more ?? []),
      ]) {
        assert(statuses.includes("fail"), pkg);
        writeFileSync(
          join(root, "index.ts"),
          code + ";throw Error('NEVER_EXECUTE')",
        );
        await verify(statuses, production);
      }
    }
    if (audit?.guide === "census-providers.md") {
      if (interactions[name]) {
        const [path, api, args, status] = interactions[name];
        writeFileSync(
          join(root, "index.ts"),
          `import { ${api} } from "@absolutejs/${path}"; ${api}(${args});`,
        );
        await verify([status], true);
      }
      const fields = rejectedFields(name);
      for (let start = 0; start < fields.length; start += 36) {
        const batch = fields.slice(start, start + 36);
        writeFileSync(
          join(root, "index.ts"),
          batch.map((probe) => probe.code).join("\n"),
        );
        const rejected = await verify(batch.map(() => "fail"));
        for (const [index, probe] of batch.entries()) {
          assert(
            rejected[index].detail.includes(probe.key),
            pkg + " " + probe.key + " " + rejected[index].detail,
          );
        }
      }
    }
    console.log(pkg, version, "provider passed");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
