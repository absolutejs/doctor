import { realpathSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { record } from "./discover.js";

// Verify the installed command without loading it or accessing tracker state.
export function renown(directory: string, bin: unknown) {
  const target = record(bin) ? bin.renown : bin;
  if (
    typeof target !== "string" ||
    !/^(?:\.\/)?[\w.-]+(?:\/[\w.-]+)*$/.test(target) ||
    target.split("/").includes("..")
  )
    return false;
  try {
    const root = realpathSync(directory),
      file = realpathSync(join(root, target));
    if (!file.startsWith(root + sep)) return false;
    const stat = statSync(file);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}
