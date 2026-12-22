import { test, expect } from "bun:test";
import { parseDoctorArgs, runDiagnostics } from "../src/index.js";
test("host checks are opt-in, focused and never run under generic repair", async () => {
  const base = ["--agent-sandbox", "--host"];
  expect(parseDoctorArgs(["--agent-sandbox", "--fix"])).not.toHaveProperty(
    "sandboxHost",
  );
  for (const args of [
    ["--host"],
    ["--gvisor"],
    [...base, "--all"],
    [...base, "--track-aliases", "--fix"],
    [...base, "--metadata-only"],
    [...base, "--build"],
    [...base, "--kernel", "/vmlinuz"],
  ])
    expect(() => parseDoctorArgs(args)).toThrow();
  expect(parseDoctorArgs([...base, "--gvisor"]).sandboxHost).toEqual({
    backend: "gvisor",
  });
  expect(
    parseDoctorArgs([
      ...base,
      "--kernel",
      "/vmlinuz",
      "--sha256",
      "0".repeat(64),
    ]).sandboxHost?.backend,
  ).toBe("microvm");
  await expect(
    runDiagnostics({ sandboxHost: { backend: "docker" }, fix: true }),
  ).rejects.toThrow();
});

test("refuse missing or mismatched runtime before host setup", async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import(
    "node:fs"
  );
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "abs-host-"));
  try {
    const name = "@absolutejs/agent-sandbox";
    const path = join(root, "node_modules", name);
    mkdirSync(path, { recursive: true });
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ dependencies: { [name]: "0.3.0" } }),
    );
    writeFileSync(
      join(path, "package.json"),
      JSON.stringify({ name, version: "0.3.0" }),
    );
    await expect(
      runDiagnostics({
        root,
        packages: [name],
        sandboxHost: { backend: "docker" },
        fix: true,
        dryRun: true,
      }),
    ).rejects.toThrow();
  } finally {
    rmSync(root, { recursive: true });
  }
});
