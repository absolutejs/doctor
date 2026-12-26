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
