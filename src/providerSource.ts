import { dirname } from "node:path";
import { factoryReview } from "./factoryReview.js";
import { context, type Input } from "./reviewContext.js";
import { absent, unknown, scanCalls } from "./source.js";
import type { Finding, ProviderContext } from "./provider.js";

type Target = { from: string; name: string; methods?: readonly string[] };
type Inspect = (
  input: Input,
  constants: { absent: typeof absent; unknown: typeof unknown },
) => void;
export type ReviewSource = (
  targets: readonly Target[],
  inspect: Inspect,
) => Promise<Finding[]>;

export function reviewSource(
  ctx: ProviderContext,
  pkg: string,
  path: string,
  production: boolean,
  targets: readonly Target[],
  inspect: Inspect,
) {
  const findings: Finding[] = [];
  const methods = new Set(targets.flatMap((t) => t.methods ?? []));
  const scan = scanCalls(
    ctx.root,
    (code) => code.includes(pkg),
    (call, loc) => {
      if (
        call.asValue ||
        !(call.from === pkg || call.from.startsWith(pkg + "/")) ||
        !targets.some(
          (t) =>
            t.from === call.from &&
            t.name === call.name &&
            (!call.method || t.methods?.includes(call.method)),
        )
      )
        return;
      if (findings.length >= 48) return false;
      const review = factoryReview(call, loc, pkg, production, "provider");
      const id = loc.id,
        label = loc.label.slice(-48) + " " + review.api.slice(0, 76);
      let same = false;
      try {
        same =
          Bun.resolveSync(
            pkg + "/diagnostics",
            dirname(call.importFile ?? loc.file),
          ) === path;
      } catch {}
      if (!same) {
        findings.push({
          id,
          label,
          status: "skip",
          detail:
            "Different package installation. Check from its project root.",
        });
        return;
      }
      inspect(context(call, review), { absent, unknown });
      const { status, detail } = review.finish();
      findings.push({ id, label, status, detail: detail.slice(0, 750) });
    },
    ctx.signal,
    { followImports: true, methods },
  );
  if (
    scan.truncated ||
    scan.skipped ||
    scan.configIssues ||
    scan.presetWarning ||
    findings.length >= 48
  )
    findings.push({
      id: "partial",
      label: "Source discovery",
      status: "warn",
      detail: "Incomplete source scan. Review syntax, aliases and size limits.",
    });
  if (!findings.length && ctx.scope !== "quick")
    findings.push({
      id: "wiring",
      label: "Source wiring",
      status: "skip",
      detail: "No supported calls found.",
    });
  return findings;
}
