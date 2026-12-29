import providerCases from "./commerceProviderCases.json";
import census from "../docs/census-exports.json";
import {
  actionApis,
  actionMethods,
  inspectAction,
} from "../src/agentExecution.js";
import { authApis, authMethods, inspectAuth } from "../src/auth.js";
import { inspectVoiceMethod, voiceMethods } from "../src/voice.js";
import { alertApis } from "../src/syncAlerts.js";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderReviews, tracker } from "../scripts/reviews";
import packages from "../docs/coverage.json";

test("the committed review queue covers each census package once", () => {
  const body = renderReviews(packages);
  expect(body).toBe(readFileSync(tracker, "utf8"));
  const names = [...body.matchAll(/^\| ([a-z0-9][a-z0-9._-]*) \|/gm)].map(
    (m) => m[1],
  );
  expect(names.sort()).toEqual(
    packages.map((p) => p.name.split("/")[1]).sort(),
  );
});

test("signals alone never close reviews and decisions reopen on pin changes", () => {
  const row = {
    name: "@absolutejs/voice",
    version: "0.16.0",
    provider: null,
    source: ["voice()"],
  };
  const group = {
    packages: ["voice@0.16.0"],
    guide: "voice-review.md",
    test: "recording-consumer.mjs",
  };
  expect(renderReviews([row], [])).toContain("[Partial](#partial) — 1");
  expect(renderReviews([{ ...row, source: [], provider: 1 }], [])).toContain(
    "[Partial](#partial) — 1",
  );
  expect(renderReviews([row], [group])).toContain("[Reviewed](#reviewed) — 1");
  expect(renderReviews([{ ...row, version: "0.17.0" }], [group])).toContain(
    "Recheck after 0.16.0",
  );
  expect(renderReviews([{ ...row, source: [] }], [group])).toContain(
    "Reconcile changed checks",
  );
  expect(() => renderReviews([row], [group, group])).toThrow("duplicate");
  expect(() => renderReviews([], [group])).toThrow("Unknown review");
});

import { completeness, renderCompleteness } from "../scripts/completeness";
import inventory from "../docs/integration-exports.json";
import audits from "../docs/completeness.json";
import { integrationApis } from "../src/integrations.js";

test("diagnostic depth is independent of baseline decisions and covers every census row once", () => {
  const body = renderCompleteness(packages);
  expect(body).toBe(readFileSync(completeness, "utf8"));
  expect(
    [...body.matchAll(/^\| ([a-z0-9][a-z0-9._-]*) \|/gm)]
      .map((m) => m[1])
      .sort(),
  ).toEqual(packages.map((p) => p.name.slice(12)).sort());
  expect(body).toContain("In progress");
  expect(() => renderCompleteness(packages, [...audits, audits[0]!])).toThrow(
    "Invalid completeness",
  );
});
test("depth reopens for changed pins and missing source checks", () => {
  const pkg = packages.find((p) => p.name === "@absolutejs/hcss")!;
  const audit = audits.find((a) => a.pin.startsWith("hcss@"))!;
  const render = (row: typeof pkg) => renderCompleteness([row], [audit]);
  expect(render(pkg)).toContain("[Signed off](#signed-off) — 1");
  expect(render({ ...pkg, version: "1.0.0" })).toContain("Reopen for 1.0.0");
  expect(render({ ...pkg, source: [] })).toContain("Restore missing source");
  expect(() =>
    renderCompleteness([pkg], [{ ...audit, compatibility: "" }]),
  ).toThrow("Incomplete sign-off");
});
test("each registered integration has a corresponding public callable export at the recorded pin", () => {
  const indexed = new Map(inventory.map((row) => [row.pkg, row]));
  expect(indexed.size).toBe(inventory.length);
  for (const row of packages) {
    const item = indexed.get(row.name.slice(12));
    if (item && item.version !== row.version) continue;
    for (const [path, names] of integrationApis(row.name)) {
      const apis = item?.apis as Record<string, string[]> | undefined;
      for (const name of names)
        expect(apis?.["." + path.slice(row.name.length)]).toContain(name);
    }
  }
});

test("the completeness queue links each audited package to its diagnostic function", () => {
  const pkg = packages.find((p) => p.name === "@absolutejs/hcss")!;
  const audit = audits.find((a) => a.pin.startsWith("hcss@"))!;
  expect(renderCompleteness([pkg], [audit])).toMatch(
    /\[hcss\]\(\.\.\/src\/businessClients\.ts#L\d+\)/,
  );
  expect(() =>
    renderCompleteness([pkg], [{ ...audit, functionName: "missingHandler" }]),
  ).toThrow("Missing diagnostic function");
});

test("an import or client method registration change reopens the specific audit", () => {
  const row = packages.find((p) => p.name === "@absolutejs/calendar")!;
  const audit = audits.find((a) => a.pin.startsWith("calendar@"))!;
  expect(renderCompleteness([row], [audit])).toContain(
    "createGoogleCalendarReader.listEvents",
  );
  for (const change of [
    { methods: [] },
    { imports: [...audit.imports, "calendar#removed"] },
  ]) {
    const tracker = renderCompleteness([row], [{ ...audit, ...change }]);
    expect(tracker).toContain("[In progress](#in-progress) — 1");
    expect(tracker).toContain("Review changed imports or client methods");
  }
});

import { visitCalls } from "../src/source.js";
import { inspectIntegration } from "../src/integrations.js";
import {
  integrationMethods,
  integrationArguments,
} from "../src/packageChecks.js";

test("each audited client method resolves on its own factory and import", () => {
  for (const audit of audits) {
    const pkg = "@absolutejs/" + audit.pin.split("@")[0];
    if (audit.exercise === "commerce-providers-runtime.mjs") {
      const name = pkg.slice(12);
      const examples = providerCases[name as keyof typeof providerCases];
      expect(
        Object.keys(examples)
          .filter((key) => key.includes("."))
          .sort(),
      ).toEqual(audit.methods);
      const exports = census.find((row) => row.pkg === name)!.apis["."];
      for (const key of Object.keys(examples))
        expect(exports).toContain(key.split(".")[0]!);
      continue;
    }
    if (audit.guide === "census-providers.md") {
      // The release inventory and the packed provider fixtures cover external methods.
      continue;
    }
    for (const name of audit.methods) {
      const [factory, method] = name.split(".");
      const voice = pkg === "@absolutejs/voice";
      const action = actionMethods(pkg).length > 0;
      const auth = authMethods(pkg).length > 0;
      const paths = (
        action
          ? actionApis(pkg)
          : auth
            ? authApis(pkg)
            : voice
              ? alertApis(pkg)
              : integrationApis(pkg)
      ).filter(([, apis]) => apis.includes(factory!));
      expect(paths.length).toBeGreaterThan(0);
      for (const [from] of paths) {
        const found: string[] = [];
        visitCalls(
          "example.ts",
          `import {${factory} as make} from "${from}";const client=make(options);client.${method}(value);`,
          (call) => {
            if (!call.method) return;
            const loc = {
              file: "example.ts",
              path: "example.ts",
              line: 1,
              id: "1",
              label: "test",
            };
            const result = action
              ? inspectAction(call, loc, pkg, true, audit.pin.split("@")[1])
              : auth
                ? inspectAuth(call, loc, pkg, true, audit.pin.split("@")[1])
                : voice
                  ? inspectVoiceMethod(
                      call,
                      loc,
                      pkg,
                      true,
                      // Legacy fallback. New providers run in voice-providers-consumer.
                      "0.16.0",
                    )
                  : inspectIntegration(call, loc, pkg, true);
            if (result) found.push(result.label);
          },
          {
            methods: new Set(
              voice || auth || action
                ? (action
                    ? actionMethods(pkg)
                    : auth
                      ? authMethods(pkg)
                      : voiceMethods
                  ).map((name) => name.split(".")[1]!)
                : integrationMethods(pkg),
            ),
            optionsArguments: integrationArguments,
          },
        );
        expect(found).toEqual([name]);
      }
    }
  }
});

test("a provider review reopens when the installed export disappears", () => {
  const row = packages.find((r) => r.name === "@absolutejs/commerce-stripe")!;
  const audit = audits.find((a) => a.pin.startsWith("commerce-stripe@"))!;
  expect(renderCompleteness([row], [audit])).toContain(
    "[Signed off](#signed-off) — 1",
  );
  expect(renderCompleteness([{ ...row, provider: null }], [audit])).toContain(
    "[In progress](#in-progress) — 1",
  );
});
