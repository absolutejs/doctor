import { parse } from "@babel/parser";

// Babel exposes its visitor as a CommonJS default in the packed Bun build.
const {
  default: traverse,
}: typeof import("@babel/traverse") = require("@babel/traverse");

export { traverse };
export function parseSource(file: string, code: string) {
  return parse(code, {
    sourceType: "unambiguous",
    plugins: [
      "typescript",
      "decorators-legacy",
      ...(/\.[cm]?ts$/.test(file) ? [] : ["jsx" as const]),
    ],
  });
}
