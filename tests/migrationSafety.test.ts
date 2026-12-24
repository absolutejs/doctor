import { test, expect } from "bun:test";
import { deploymentReport } from "../src/deploy";
test("declared migrations require unexpired and complete diagnostics", () => {
  const data = {
    signature: true,
    source: true,
    environment: true,
    runtime: true,
    artifact: true,
    diagnostics: true,
    recovery: true,
    migration: "ready",
  };
  const proof = {
    attempt: "fixture",
    backup: true,
    restored: true,
    reconciled: true,
    revision: true,
    read: true,
    write: true,
    checkedAt: Date.now(),
    expiresAt: Date.now() + 10000,
  };
  expect(deploymentReport(data)?.status).toBe("fail");
  expect(deploymentReport({ ...data, migrationSafety: proof })?.status).toBe(
    "ok",
  );
  for (const change of [
    { expiresAt: 1 },
    { checkedAt: Date.now() + 50000 },
    { attempt: "" },
    ...["backup", "restored", "reconciled", "revision", "read", "write"].map(
      (k) => ({ [k]: false }),
    ),
  ])
    expect(
      deploymentReport({ ...data, migrationSafety: { ...proof, ...change } })
        ?.status,
    ).toBe("fail");
  expect(deploymentReport({ ...data, migration: "not-required" })?.status).toBe(
    "ok",
  );
});
