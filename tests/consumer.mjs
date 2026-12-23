import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export function withConsumer(flag, packages, test) {
  const root = mkdtempSync(join(tmpdir(), "doctor-consumer-"));
  const local = join(root, "doctor.tgz");
  function run(cwd, args, exit = 0, env = process.env) {
    const result = Bun.spawnSync([process.execPath, ...args], { cwd, env });
    assert.equal(
      result.exitCode,
      exit,
      args[0] +
        " expected exit " +
        exit +
        " got " +
        result.exitCode +
        " " +
        result.stderr.toString().slice(-500),
    );
    return result.stdout.toString();
  }
  try {
    if (!process.env.DOCTOR_SPEC)
      run(process.cwd(), [
        "pm",
        "pack",
        "--ignore-scripts",
        "--quiet",
        "--filename",
        local,
      ]);
    const dependencies = {
      "@absolutejs/doctor": process.env.DOCTOR_SPEC ?? "file:" + local,
      ...packages,
      ...(process.env.ABSOLUTE_SPEC
        ? {
            "@absolutejs/absolute": process.env.ABSOLUTE_SPEC,
            elysia: "2.0.0-rc.1",
          }
        : {}),
    };
    function install() {
      writeFileSync(
        join(root, "package.json"),
        JSON.stringify({
          private: true,
          dependencies,
          ...(process.env.SYNC_PACKS
            ? {
                overrides: Object.fromEntries(
                  Object.entries(dependencies).filter(
                    ([name, spec]) =>
                      name !== "@absolutejs/doctor" && spec.startsWith("file:"),
                  ),
                ),
              }
            : {}),
          ...(process.env.ABSOLUTE_SPEC && process.env.DOCTOR_OVERRIDE === "1"
            ? {
                overrides: {
                  "@absolutejs/doctor": dependencies["@absolutejs/doctor"],
                },
              }
            : {}),
        }),
      );
      run(root, [
        "install",
        "--ignore-scripts",
        "--omit=optional",
        "--omit=peer",
      ]);
    }
    install();
    if (process.env.ABSOLUTE_SPEC)
      writeFileSync(join(root, "absolute.config.ts"), "export default {}");
    function check(code, flags = [flag], exit = 0, extra = {}) {
      writeFileSync(
        join(root, "index.ts"),
        code + ";throw Error('NEVER_EXECUTE')",
      );
      const cli = process.env.ABSOLUTE_SPEC
        ? ["node_modules/@absolutejs/absolute/dist/cli/index.js", "doctor"]
        : ["node_modules/@absolutejs/doctor/dist/cli.js"];
      const output = run(root, [...cli, ...flags, "--json"], exit, {
        PATH: process.env.PATH,
        HOME: root,
        TELEMETRY_OFF: "1",
        ...extra,
      });
      assert(!output.includes("PRIVATE_MARKER"));
      return JSON.parse(output).checks;
    }
    test({ run, root, dependencies, check, install });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
