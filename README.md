# @absolutejs/doctor

Inspect a Bun project's installed direct dependencies using published AbsoluteJS
manifests. Works without the framework, Elysia, Rust or a running application.

```sh
bun add -d @absolutejs/doctor
bun run absolute-doctor
bun run absolute-doctor --list
bun run absolute-doctor --queue --json
bun run absolute-doctor --package @vendor/jobs
```

Run in the directory containing the project's package.json. The Queue example
requires an installed `@absolutejs/queue`. Use the exact npm name after
`--package` for any supported dependency. Only official `@absolutejs/*`
names have short selectors. Repeated selections are combined. An unknown
selection fails with exit code 2.

## What 0.1 checks

- Reads installed dependencies, dev dependencies and optional dependencies
  from this project, including hoisted installs and linked workspaces.
  Only packages declaring `absolutejs.manifestContract` participate.
- Checks the exported `./manifest.json` against the AbsoluteJS manifest schema
  and confirms package identity and contract. Supports contract 1 and 2.
  Unsupported contracts produce a warning. Broken exports fail validation.
- Resolves peers from the package directory. The npm peer range takes
  precedence over a manifest range for the same package. Missing or incompatible
  required peers fail. Missing optional peers are skipped and incompatible
  optional peers warn. Non-semver requirements need manual review.
- Checks environment key presence in the current process. Empty values count as
  present. Missing required keys warn because deployment settings may differ.
  Conditional keys and service connectivity stay unverified.
- Leaves application code, provider modules, manifest tools and configuration
  scripts unloaded. Doctor does not install dependencies, change files or make
  service requests. This is a metadata check. It cannot diagnose packages
  without published manifests or infer whether runtime features are enabled.

Exit code 0 means no failures, 1 means failed checks and 2 means invalid input
or an unreadable project. `--json` emits one JSON document. Inspect
`packages` to distinguish a clean report from an empty project. `--list`
validates metadata without checking peers or the environment.

## Library

```ts
import { diagnose, listPackages } from "@absolutejs/doctor";

const root = process.cwd();
const packages = listPackages({ root });
const report = diagnose({ root, envKeys: Object.keys(process.env) });
console.log(
  packages.length,
  report.checks.filter((c) => c.status === "fail"),
);
process.exitCode = report.exitCode;
```

Pass an array of exact names as `packages` to focus the library. The
`schemaVersion: 1` check report contains `packages`, `checks` and `exitCode`.
Each check carries a stable ID, package name, status, label and detail.
Do not pass environment values. The library only needs names.

## Development

Run `bun install --frozen-lockfile` and `bun run check:package`.
See [LICENSE](LICENSE) for the Business Source License 1.1 and additional use grant.
