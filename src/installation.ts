import { realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
const safeName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;
export const packageName = (name: string) =>
  name.length <= 214 && safeName.test(name);
export function installation(root: string, name: string) {
  if (!packageName(name)) return;
  for (let cursor = resolve(root); ; cursor = dirname(cursor)) {
    const path = join(cursor, "node_modules", name);
    if (statSync(path, { throwIfNoEntry: false })) {
      return realpathSync(path);
    }
    if (dirname(cursor) === cursor) return;
  }
}
