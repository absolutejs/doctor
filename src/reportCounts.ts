export function counts<K extends string>(
  data: Record<string, unknown>,
  ...keys: K[]
): data is Record<string, unknown> & Record<K, number> {
  return keys.every((k) => {
    const n = data[k];
    return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  });
}
