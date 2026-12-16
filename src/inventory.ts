import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const ignored = new Set([
  "node_modules",
  "target",
  "dist",
  "build",
  "coverage",
  "vendor",
]);
const testDirs = new Set(["test", "tests", "__tests__", "fixtures"]);
export function inventory(
  root: string,
  signal?: AbortSignal,
  source: boolean | "removals" = true,
) {
  const files = new Map<string, string>();
  const json = new Set<string>(),
    blocked = new Set<string>();
  let truncated = false;

  const directories = [root];
  let entries = 0,
    bytes = 0,
    skipped = 0;
  walk: for (const dir of directories) {
    let children;
    try {
      children = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    } catch {
      skipped++;
      continue;
    }
    for (const entry of children) {
      if (signal?.aborted) {
        truncated = true;
        break walk;
      }
      if (++entries > 50000) {
        truncated = true;
        break walk;
      }
      const name = entry.name;
      const file = join(dir, name);
      if (
        name.startsWith(".") ||
        entry.isSymbolicLink() ||
        (entry.isDirectory() &&
          (ignored.has(name) || (source !== "removals" && testDirs.has(name))))
      ) {
        blocked.add(file);
        continue;
      }
      if (entry.isFile() && name.endsWith(".json")) {
        json.add(file);
        continue;
      }
      if (entry.isDirectory()) {
        directories.push(file);
        continue;
      }
      if (
        source === "removals" &&
        entry.isFile() &&
        /\.(vue|svelte|astro|mdx)$/.test(name)
      )
        skipped++;
      if (!entry.isFile() || !/\.[cm]?[jt]sx?$/.test(name)) continue;
      if (
        source !== "removals" &&
        /\.(test|spec|d)\.[cm]?[jt]sx?$/.test(name)
      ) {
        blocked.add(file);
        continue;
      }
      if (!source) continue;
      let code: string;
      try {
        const stat = lstatSync(file);
        if (!stat.isFile() || stat.size > 1024 * 1024) {
          blocked.add(file);
          skipped++;
          continue;
        }
        if ((bytes += stat.size) > 32 * 1024 * 1024) {
          truncated = true;
          break walk;
        }
        code = readFileSync(file, "utf8");
      } catch {
        blocked.add(file);
        skipped++;
        continue;
      }
      files.set(file, code);
    }
  }
  return { files, json, blocked, truncated, skipped };
}
