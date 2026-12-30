# @absolutejs/doctor

[Diagnostic completeness and next steps](https://github.com/absolutejs/doctor/blob/main/docs/completeness.md) ·
[Provider releases](https://github.com/absolutejs/doctor/blob/main/docs/provider-releases.md) ·
[Package review status](https://github.com/absolutejs/doctor/blob/main/docs/reviews.md) ·
[Coverage and review procedure](https://github.com/absolutejs/doctor/blob/main/docs/diagnostics.md)
[AI tool classification and recovery checks](https://github.com/absolutejs/doctor/blob/main/docs/ai-review.md)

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

## Local repairs

With Doctor 0.4 or later, use `bun run absolute-doctor --fix --dry-run` to
preview changes and `bun run absolute-doctor --fix` to apply them. Add a
selector such as `--queue` to restrict both checks and changes. JSON includes
a `repairs` array with planned, applied or skipped actions. Preview leaves
failing checks visible and retains their exit code.

Doctor adds blank required, unconditional keys to `.env.example` when absent
from the environment. It preserves existing entries and never fills in a
secret. The environment warning stays until you configure the actual key.
The host also supports creating missing project directories. Links and
conflicting paths are skipped. After writes, Doctor checks the results and
reruns diagnostics. On error it attempts to undo only its own unchanged edits.

### Repairing inherited aliases

With Doctor 0.10 or later, preview the app config changes for a specific
package before applying them.

```sh
bun run absolute-doctor --queue --fix --dry-run
bun run absolute-doctor --queue --fix
```

Use the same flags with `absolute doctor` from beta.526. A general `--fix`
leaves aliases alone. For a selected package, Doctor traces the affected
calls again and can add missing `compilerOptions.paths` or `baseUrl` to the
consuming `tsconfig.json` or `jsconfig.json`. The preview shows each file
and the proposed settings. Check the full table because a local `paths`
table replaces inherited mappings. From Doctor 0.11 and AbsoluteJS beta.527,
commit the generated `tsconfig.json.doctor.json` or `jsconfig.json.doctor.json`
alongside the config. It records fingerprints of the settings Doctor copied.

After a preset upgrade, run `bun run absolute-doctor --all` or select the
original package. Repeat the preview and repair above to update untouched
mappings. Doctor preserves local edits and deletions. It flags conflicting
changes and skips removals when scanned JS/TS files mention the alias prefix.
From Doctor 0.12 and AbsoluteJS beta.528, the removal check also scans tests
and follows constants, string concatenation and template literals in imports
and common loaders. An unknown runtime prefix or incomplete scan blocks
automatic removal. Review custom loaders and files outside the scan yourself.

For an existing copy, explicitly opt in with
`bun run absolute-doctor --queue --fix --track-aliases --dry-run`.
Remove `--dry-run` to create only the tracking file. Adoption requires a single
root config. From Doctor 0.12, one matching alias is enough. With a partial
match, Doctor tracks only the matching keys shown in the preview. It leaves
the base URL, custom entries, missing keys and future additions alone. Full
matches still follow the entire table.

Doctor keeps comments, existing options and fallback order. It skips unsafe
or ambiguous edits, including linked configs, package-name remaps and
catch-all keys. Automatic copying is limited to local targets with alias
keys beginning with `@/`, `~/` or `#`. A failed verification triggers
rollback. The shared preset stays untouched. Test the import with Bun
afterward. Doctor never starts your app to verify it.

Providers can return a warning or failure with a structured proposal.
For compatibility, check `context.repairOperations?.includes("mkdir")`
before adding the optional operation. The other supported form is
`{ kind: "env-example", key: "MY_API_KEY" }`.

```ts
const proposal = {
  id: "cache",
  summary: "Create the local cache directory",
  operation: { kind: "mkdir", path: "cache/jobs" },
} as const;
```

The host never executes proposal text. Providers are still trusted code and
can have side effects even during preview. The standalone CLI never installs
dependencies. Framework dependency alignment requires
`absolute doctor --fix --install`.

## Manifest checks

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

## Package providers

The [coverage tracker](docs/completeness.md) counts packages that ship a
`./diagnostics` export separately from detailed offline reviews. A package
can have dedicated checks implemented inside Doctor without shipping a provider.
Follow the [deep audit queue](docs/completeness.md#deep-audit-queue) for the 102 packages that started with option checks.
Use the [provider release index](docs/provider-releases.md) to find the verified
package version for each migration. The [census guide](docs/census-providers.md)
lists the specific calls and configuration checks covered by the latest reviews.

Doctor 0.148.0 also ships its own provider. It checks provider definitions,
package selection, timeouts and build options in projects that call Doctor.

By default a provider owns its package’s source checks. Starting in 0.146.0,
set `absolutejs.doctorHostChecks` to the boolean `true` alongside
`absolutejs.doctorContract` to retain shared host wiring and source checks.
Older versions can run the provider but may omit host checks for that package.
The [Commerce provider guide](docs/commerce-providers.md) covers five examples.


Doctor 0.2 automatically runs compatible diagnostics from installed direct
dependencies, including third-party packages. Treat them as trusted project
code. Use `--list` for discovery or `--metadata-only` to skip execution.
The library function `diagnose()` remains metadata-only. Use
`await runDiagnostics()` for executable checks.

Declare `"absolutejs": { "doctorContract": 1 }` in package.json and export
`"./diagnostics": "./dist/checks.js"`. A package can also publish its manifest.
The default export must conform to the provider contract.

```ts
import type { DiagnosticsProvider } from "@absolutejs/doctor";

export default {
  contract: 1,
  check({ root, scope, signal }) {
    if (signal.aborted) return [];
    return [
      {
        id: "settings",
        status: "ok",
        label: "Settings",
        detail: "Local settings checked in " + scope + " mode.",
      },
    ];
  },
} satisfies DiagnosticsProvider;
```

The host assigns package names and prefixes IDs. Return at most 100 findings
and 64 KiB of JSON. IDs start with a lowercase letter and use lowercase
letters, digits, dots, dashes and underscores. Keep labels within 128 characters
and details within 1024. Optional `proposal: { id, summary }` is advisory.
Never return secrets or terminal controls. Validated text is shown to users.

Checks run sequentially. The default scope is `quick` with a three-second
deadline per package. A selector requests `focused` and `--all` requests
detailed local checks across packages. Both have ten seconds per package.
The default capability is `local`. With Doctor 0.3, a provider can also declare
`"doctorCapabilities": ["build"]` next to `doctorContract`. For example,
`absolute-doctor --compute --build` gives one selected provider the additional
`build` capability, a two-minute deadline and temporary build storage.
Use this only with trusted projects because builds may run dependency scripts.
`--all` never grants build permission. Library callers can pass
`{ packages: ['@absolutejs/compute'], build: true }` to `runDiagnostics`.
Without build permission, providers should read local evidence,
skip inapplicable checks, honor cancellation and avoid writes, installs,
network access and launching services. Use the supplied project root. The
child runs in a temporary directory with a reduced environment and its own
output streams discarded. This contains crashes. It is not an OS sandbox.
A timeout or malformed response fails that package and remaining checks run.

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

## Commerce in Doctor 0.145

The [Commerce review](docs/commerce-contracts-review.md) covers storefront stock, GS1 identifiers, browser and ZPL labels, and machine bridge jobs and telemetry.

## Billing, Blob, Compliance, Consent and Compute in Doctor 0.144

The [package review](docs/platform-contracts-review.md) covers billing inputs, blob byte limits, messaging evidence, consent choices and Compute pool and stream limits.

## Audit and artifact checks in Doctor 0.143

The [audit review](docs/audit-contracts-review.md) covers managed and synthetic artifacts, GitHub workflow identity, event delivery, Postgres query limits and S3 upload recovery.

## Agent protocols in Doctor 0.142

The [protocol review](docs/protocol-contracts-review.md) covers A2A, Agent Reputation, Agents MCP, MCP, Policy and WebMCP, including how Doctor handles conflicting task tenants and tool permissions.

## Agent Exchange extensions in Doctor 0.141

See the [extension review](docs/exchange-extensions-review.md) for 21 package audits, the PostgreSQL permission store correction and Gmail and Graph eligibility findings.

## Agent diagnostics in Doctor 0.140

The [agent review](docs/agent-contracts-review.md) covers Memory, Inbox, Discovery, Exchange, Trust and Conformance.

## Agents and AI in Doctor 0.139

See the [Agents and AI review](docs/agent-execution-review.md) for the eight package versions, checked APIs and offline test boundaries.

## Auth in Doctor 0.138

Run `absolute-doctor --auth --production` to review session storage, cookie settings, OAuth routes, OIDC stores and mobile clients. Use `--auth-expo` and `--auth-twilio` for the adapters. The [Auth guide](docs/auth-review.md) lists verified versions and the Twilio peer mismatch.

## Voice in Doctor 0.137

Run `absolute-doctor --voice --production` to check provider grants, render and transcription plans, model budgets and interruption settings. The [Voice guide](docs/voice-review.md) lists the 19 factory checks for 17 adapters and the limits of offline review.

## Offline checks in Doctor 0.136

The [package tracker](docs/completeness.md) links the 61 integration audits and 204 additional [offline contract reviews](docs/census-audit.md). Run `absolute-doctor --auth-expo --eden --production` to check mobile authentication, pagination and request deadlines.


## Integration checks in Doctor 0.135

Run `absolute-doctor --chat-matrix --production` to check the homeserver,
room IDs and pagination cursors. The [audit guide](docs/integration-audit.md)
covers 39 library integrations and the installed Renown CLI. The
[completeness tracker](docs/completeness.md) links all 61 integration
audits to their handlers, tests and offline scope.

## Integration checks in Doctor 0.134

Run `absolute-doctor --calendar --commerce-wishes --production` to review synchronization and payment inputs. See the [15 priority audits](docs/priority-review.md) for service, analytics, UI and evidence checks.

## Integration checks in Doctor 0.133

Use `absolute-doctor --browser-session --job-sources --production` to check pool access and job board configuration. The [audit guide](docs/integration-depth.md) covers package options, client calls and runtime limits.

## Integration checks in Doctor 0.132

Run `absolute-doctor --browser-session --chat-matrix --production` to check
browser authorization and Matrix configuration. The [integration guide](docs/integration-review.md)
covers supported selectors, diagnostics and runtime checks for 43 packages.

## Adapter configuration in Doctor 0.131

Run `absolute-doctor --audit-postgres --audit-s3 --production` to inspect
sink configuration. The [adapter review](docs/adapter-review.md) covers
storage, meetings, workers, linked credentials and private readiness reports.

## Tooling and Voice Tester

Use `absolute-doctor --cli --demo` to check visible deployment definitions
and voiceover settings. The [tooling guide](docs/tooling-review.md) also
covers package prerequisites and local release history.

Run `absolute-doctor --voice-tester --production` to review scenario inputs
without placing calls. Use `runTwilioScenario` with a WebSocket URL or
`runScenario` with a prebuilt transport. See the [Voice guide](docs/voice-review.md)
for the separate host and adapter checks.

## Adapter checks in Doctor 0.5

Doctor matches each slot against the contracts implemented by validated direct
dependencies, including when you focus on one host. JSON includes the slot
contract, candidate packages, required flag and any advertised built-in option.
These are available choices. Doctor cannot confirm runtime wiring from metadata.
An unmatched required slot is a warning because application code can supply it.

Checks under `adapter/<contract>/` cover declared peer ranges, environment keys
and services. A package with several implementations also includes the zero-based
implementation index. Adapter-only issues are advisory. A missing required host
peer still fails. Doctor checks `engines.bun` against the running Bun version.

Use `absolute-doctor --voice-deepgram --fix --dry-run --json` to preview blank
keys for a directly installed adapter. Only explicitly selected packages with
one implementation can propose adapter key edits. A general fix leaves those
keys alone. Conditional and optional keys are never added. No command installs
an adapter, writes credentials or contacts a declared service.

See the [diagnostic inventory](https://github.com/absolutejs/doctor/blob/main/docs/diagnostics.md)
for the package-by-package survey and the boundaries of local checks.

## Application wiring in Doctor 0.6

In AbsoluteJS beta.545 or later, run `absolute doctor --framework-only --production` after building to inspect frontend outputs without running package providers. The framework owns these checks. Standalone Doctor keeps its package scopes.

Run `absolute-doctor --deploy --production` to [review deployment configuration and signed build evidence](docs/deploy-review.md).

Run `absolute-doctor --dispatch --production` to [check messaging, retry settings and notification readiness](docs/dispatch-review.md).

Run `absolute-doctor --voice --json` to inspect direct calls to Voice, or
`absolute-doctor --all` to include all participating dependencies. The shared
source scan runs on focused and all checks. Metadata-only runs never parse
application code. Quick checks keep their existing provider behavior.

Doctor reads the host's server wiring recipes and matches imported calls to
adapter factories by exact module and export. For example, with Voice and
Voice Deepgram installed directly, this reports the source line and the
`voice/stt` contract.

```ts
import { voice } from "@absolutejs/voice";
import { deepgram as speech } from "@absolutejs/voice-deepgram";

const stt = speech(options);
voice({ ...settings, stt });
```

A `source.kind` of `slot` identifies a host call and its slot. An incompatible
declared contract fails with a review proposal. A `factory` result identifies
a call alone. It does not establish which service uses it. No source text,
argument values or credentials are copied to the report. Doctor never
rewrites the application based on these observations.

Doctor follows simple constants, object properties and arrays through
relative JS and TS imports, including named, default and namespace imports
and explicit re-exports. For example, move the settings into a separate file.

```ts
// speech.ts
import { deepgram } from "@absolutejs/voice-deepgram";
export const speech = { stt: deepgram(options) };

// server.ts
import { voice } from "@absolutejs/voice";
import { speech } from "./speech";
voice(speech);
```

The report points to the host call in `server.ts`. Doctor checks the adapter
installation from `speech.ts`. It only follows files included in the scan.

Doctor 0.9 uses the nearest `tsconfig.json` or `jsconfig.json` for each
importing file. With the following config, `import { speech } from "@/speech"`
can find `src/speech.ts`.

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"], "~/services": ["src/services/index.ts"] }
  }
}
```

Exact keys take precedence, followed by the longest matching wildcard prefix.
Targets are tried in order. A missing target allows a fallback. An ambiguous
or excluded target stops resolution.

### Shared TypeScript presets

Doctor follows local and installed JSON presets, including ordered arrays.
For example, an app can inherit team defaults and set its own aliases.

```json
{
  "extends": ["@team/config/bun.json", "./project.json"],
  "compilerOptions": { "paths": { "@/*": ["./src/*"] } }
}
```

The scan looks up each package from the config that references it. This
includes hoisted dependencies and linked workspaces. It respects JSON
exports, the package's `tsconfig` field and the default `tsconfig.json`.
Relative parents of a package preset must stay inside that package. Doctor
expands `${configDir}` using each consuming project's config directory.
Source files still have to be inside the scanned project.

An inherited alias is evidence of TypeScript wiring. Bun may resolve it
differently. Doctor warns when it follows one. If Bun cannot load the
module, preview a focused repair or declare the mapping in the app's own config. Providers can show
the optional `presetWarning` returned by `scanCalls`.

Missing, inaccessible, cyclic or unsupported presets produce a coverage
warning. Doctor skips affected bare imports. It never installs presets
or executes compiler plugins. Presets and package metadata share the
256 KiB per-file and 2 MiB total config limits, with up to 12 levels of
inheritance.

Ambiguous paths, export stars, cycles, dynamic imports, later
spreads and wrappers can leave selection unknown. This is static evidence.
Other modules may change shared objects at runtime. Missing evidence does not mean an adapter is unused.
Availability and environment requirements remain visible independently.

The shared scanner visits up to 50,000 directory entries and 32 MiB of
JS/TS source, with a 1 MiB per-file limit and 96 observations. It skips
symlinks, hidden files, dependencies, common test and output directories.
Incomplete scans warn. Packages with dedicated providers keep their own
checks. Provider authors can reuse `visitCalls` and `scanCalls` from
`@absolutejs/doctor/source` without importing application modules.
Pass `{ followImports: true }` as the fifth argument of `scanCalls` to include
relative and aliased importers of matching modules. Check `configIssues` in the scan result for unreadable or unsupported settings. Use `reference.importFile` to resolve
a package from its importing module. `visitCalls` only analyzes the given text.
The project scan bounds the relative import index and lookups at 100,000
each and reparsing for linked exports at 8 MiB.

## Explicit application entry points

Doctor 0.13 recognizes the following opt-in in a package's `package.json`.
Use this for calls that take the manifest's configuration as their first
argument. The example is from Auth 0.113.3.

```json
{
  "absolutejs": {
    "manifestContract": 2,
    "doctorWiring": {
      "contract": 1,
      "builtInFactories": true,
      "calls": {
        ".": ["auth", "createAuthApplications"],
        "./server": ["auth"]
      },
      "environment": { "providersConfiguration": "providersFromEnv" }
    }
  }
}
```

Run `bun run absolute-doctor --auth` in an app. Named calls use the existing
slot contracts, including optional slots omitted from the default recipe.
With `builtInFactories`, a slot's exact `<own-package>#<export>` hints
also identify root factories, including those that need application-owned
database clients. Other packages' hints never grant a contract.
When a required slot is absent, Doctor asks you to check the default.
Literal booleans, numbers, integer constraints and inclusive numeric bounds
are checked against top-level manifest settings. Other constraints still
need application validation.

The optional environment map binds a field to a named helper from the
package root. For a requirement with `when: "providersConfiguration.google"`,
Doctor checks the environment key only when the field uses the bound helper
with a single object argument containing a visible `google` options object.
Manual credentials, custom environment arguments and unresolved calls stay
unverified. This reports key presence only. Conditional keys are never
automatically written. Quick and metadata-only modes skip this analysis.

Use explicit bindings for shared manifest checks. Dedicated providers own
their host analysis and can add deeper runtime-specific checks. Test a
packed integration with `bun tests/auth-consumer.mjs` after building Doctor.

## Factories that return the store directly

With Blob 0.8, run `absolute doctor --blob` or `bunx @absolutejs/doctor --blob`.
Doctor 0.14 recognizes direct store calls through named imports and aliases.
For example, a local store with a blank root fails even if no upload has run.

For a manifest slot with `configPath` set to `$self`, declare the exported
factory in package.json under `absolutejs`.

```json
{
  "doctorWiring": {
    "contract": 1,
    "self": [
      {
        "path": "./aws-s3",
        "name": "awsS3BlobStore",
        "slot": "store",
        "strings": ["bucket"],
        "clients": ["client"],
        "peerHelpers": ["awsS3Client"]
      }
    ]
  }
}
```

The path must be an export of this package. Strings must be nonblank.
Clients reject missing or primitive values. Doctor cannot prove a dynamic
client is usable. A matching manifest recipe supplies settings and SDK
requirements. Calling the factory or one of its listed helpers on that
subpath activates those optional package peers. Recipe credentials can
depend on how a client was built. Declare a fallback such as
`"envFallback": { "UPLOADTHING_TOKEN": ["api", "token"] }` to check that
recipe key only when both overrides are absent. See the [Blob review](docs/blob-review.md).

## Standalone providers across packages

With Doctor 0.15, run `absolute doctor --commerce` or
`absolute doctor --commerce-barcodes`. Standalone Bun projects can use
`bunx @absolutejs/doctor` with the same selectors. See the
[Commerce review](docs/commerce-review.md) for compatible versions.

For an app-owned provider, the host can declare these package.json fields
under `absolutejs.doctorWiring`.

```json
{
  "contract": 1,
  "standaloneSlots": ["payment", "shipping", "email"],
  "calls": { ".": ["createStorefrontCheckout"] },
  "inputs": { "createStorefrontCheckout": { "payment": "payment" } }
}
```

Each standalone slot must declare `configPath: "$self"`. The input map
connects a required slot to the corresponding property in a specific
function's first argument. Omit that map for independent factories.

An external adapter can use a self rule without a slot. Its export and
factory must match one implementation in its own manifest. For example,
Stripe supports a single webhook secret or a list during rotation.

```json
{
  "contract": 1,
  "self": [
    {
      "path": ".",
      "name": "createStripePayment",
      "strings": ["secretKey", "webhookSecret"],
      "alternativeLists": { "webhookSecret": "webhookSecrets" }
    }
  ]
}
```

Use `optionalStrings` for nonblank IDs and `optionalCallbacks` for transports.
Doctor checks simple literals and direct references to declared environment
keys. A factory call establishes construction. An input check separately
establishes whether a known factory matches the requested contract.

## Checking delivery to subscribed clients

Doctor 0.19 and AbsoluteJS beta.536 accept Sync 4.2 delivery evidence.
[Run a controlled write](docs/sync-review.md#testing-a-committed-write)
against a dedicated test collection, then run
`absolute doctor --sync --evidence delivery.json` within one minute.
Doctor checks independent database visibility, client receipts and cleanup.
Only the explicitly invoked operator task writes data.

## Checking a running cluster and contact sources

Doctor 0.18 and AbsoluteJS beta.535 add local replica reports and checks
for contact discovery and engagement sources.

```sh
absolute doctor --sync --evidence sync-report.json
absolute doctor --discover --engagement
```

[Collect a Sync 4.1 snapshot](docs/sync-review.md#checking-a-live-bus) on the
connected engine. Doctor reads a recent operator-provided file without
opening a transport. [Discover and Engagement](docs/discovery-review.md)
check wiring without contacting providers.

## Checking Sync before scaling out

Use Doctor 0.17 or AbsoluteJS beta.533 with Sync 4.0.2 or later.

```sh
absolute doctor --sync --production
absolute-doctor --sync --production --json
```

A process-local bus can connect engines inside one process. If you run multiple
replicas, connect them to the same shared bus. Doctor checks the bus contract,
client wiring and CRDT exports without opening a connection. It cannot count
replicas or verify live delivery. See the [Sync review](docs/sync-review.md)
for the checks and a deployment test.

## Reviewing persistence before deployment

Use Doctor 0.16 or AbsoluteJS beta.532 with a package selector or `--all`.

```sh
absolute doctor --policy --outcomes --agent-reputation --production
bunx @absolutejs/doctor --all --production
```

`NODE_ENV=production` enables the same review for source scans. In code,
pass `production: true` or `false` to `runDiagnostics` to override it.
Quick and metadata-only runs still skip application source. A production
warning asks you to check whether the call can run in deployment. Memory
stores can be intentional. Doctor leaves them unchanged.

A package can mark a self factory with `"ephemeral": true`. A persistent
alternative can specify `"clients": ["db"]` and a `migrationExport` naming
the schema or SQL helper on its own subpath. Reference a manifest
implementation to reuse its peer checks. For an opted-in application API,
`"productionFlags": {"createAgentReputation": ["allowUnverified"]}`
warns on literal true. See the [review and test cases](docs/persistence-review.md).

## Worker health

With Doctor 0.20 or AbsoluteJS beta.537, capture a snapshot in the process that owns the worker or pool.

```ts
await Bun.write("queue.json", JSON.stringify(worker.diagnostics()));
await Bun.write(
  "compute.json",
  JSON.stringify(pool.diagnostics({ stallMs: 30000 })),
);
```

```sh
absolute-doctor --queue --evidence queue.json
absolute-doctor --compute --evidence compute.json
```

Run each command within one minute. The equivalent framework command starts with `absolute doctor`. See [worker checks](docs/worker-review.md) for interpretation and limits.

Doctor 0.21 and AbsoluteJS beta.538 also accept fleet and job recovery reports through the same flags. Import `workerMember`, `workerFleet` and `trackJobRecovery` from `@absolutejs/doctor/workers`. See [the capture examples](docs/worker-review.md#fleet-availability) to check an expected roster or a single persisted Queue retry.

## Payments

Run `absolute-doctor --voice --production` for [Voice and adapter checks](docs/voice-review.md). Review a redacted production snapshot using `--voice --evidence voice.json`.

See [MCP, A2A and WebMCP diagnostics](docs/protocol-review.md) for transport, authorization, capability and local conformance checks.

Use `absolute-doctor --agency --execution --production` to [review action gates and adapter certification](docs/control-review.md). Add `--agent-trust`, `--agent-discovery` and `--agent-conformance` for direct dependencies, or use `--agent` for Agent subpaths.

Run `absolute-doctor --agent-exchange --production` for [Agent Exchange diagnostics](docs/exchange-review.md). Select individual adapters or use `--all --production`. Review an offline provider snapshot or explicit sandbox result with `--agent-exchange-provider-conformance --evidence exchange.json`.

Run `absolute-doctor --agent --production` for [agent stacks, runtime budgets, authorization and tools](docs/agent-review.md). Use `--agent --evidence agent.json` with Agent 0.39 readiness reports.

Run `absolute-doctor --ai --production` for [AI provider checks](docs/ai-review.md). Use `--ai --evidence ai.json` to review model capacity, fallback readiness or a recorded stream.

Run `absolute-doctor --wallet --production` for store wiring. Select `--billing`, `--commerce`, `--commerce-stripe`, `--commerce-square`, `--commerce-nmi` or `--wallet-stripe` for checkout, webhook and reconciliation checks. Doctor 0.34 includes [payment checks](docs/payments-review.md) for atomic funding support, signed webhook receipts, available Stripe balance, automatic payout membership, recorded funding and prepaid operation receipts. These checks accept private, redacted reports through the existing `--evidence` flag.

## Observability

Run `absolute-doctor --observability --production` to compare managed browser and server configuration. Use `--beacon --replay --errors --diagnostics --telemetry --metrics` for those direct packages, or `--all --production` for the full project. These checks do not transmit events. See the [observability review](https://github.com/absolutejs/doctor/blob/main/docs/observability-review.md).

Run `absolute-doctor --commerce --evidence reconciliation.json` to review a recent [checkout audit](docs/payments-review.md#reconcile-existing-checkouts). Doctor 0.35 supports NMI and Stripe settlement readers. Recovery requires a separate authorized application operation.

Doctor 0.43 checks [subscription memberships](docs/membership-review.md), scoped migration and pending credit delivery.

Doctor 0.42 checks [payment disputes](docs/dispute-review.md), evidence processing, verified reviews and net loss inputs.

Doctor 0.41 checks [returns and exchanges](docs/returns-review.md), claimed quantities, inspection decisions, upgrade verification and private audit evidence.

Doctor 0.40 checks [loyalty and referral rewards](docs/loyalty-review.md), scoped points redemption and unresolved refund shortfalls.

Doctor 0.39 checks [gift cards and store credit](docs/gift-card-review.md), redemption keys, held payments and redacted ledger evidence.

Doctor 0.38 checks [discounts](docs/discount-review.md), stacked codes and paid orders awaiting discount review.

Doctor 0.37 checks [inventory reservations](docs/inventory-review.md) for counted variants. Checkout evidence reports paid orders waiting for stock.

Run `absolute-doctor --commerce --evidence fulfillment.json` to review a recent [fulfillment audit](docs/fulfillment-review.md). Doctor 0.36 also checks CustomCat, Dubow, EasyPost and procurement recovery.

### Managed PDF checks in 0.61

Doctor checks literal `createOCRGateway` configurations for tenant, page or whole-PDF mode, explicit limits, protected output callbacks, retention acceptance and multimodal pricing. It checks extraction grants and flags legacy local-trust omissions and retired OCR defaults in Documents and RAG. Dynamic values need host verification. Doctor does not open documents, test storage security or contact a model. Run the bounded PDF fixture on each Linux worker image before enabling paid work.

### Transcription in 0.62

Run Doctor on the recording worker and Voice host. It checks visible duration terms, direct HTTPS receipt acceptance, protected storage methods, upload and turn limits, grant hashes and retired transcription settings. The buffered Voice adapter needs a turn gateway and authorize callback. Direct RAG transcribers need separate host admission. Verify runtime wiring, decoder installation and actual account pricing independently. Doctor processes source without playing or uploading recordings.

### Durable media jobs

With AI Gateway 0.6, Doctor checks visible createMediaGateway configuration for a tenant, account, route, kind, transactional client, protected store and adapter methods. It checks visible enqueue grants for required identifiers, an input digest, a positive maximum and a deadline within 24 hours. Independently verify provider limits and settlement evidence, run durable workers and restrict cancellation and review to authorized callers. Static checks cannot prove these host guarantees.

### Fixed-price media

Doctor 0.64 recognizes AI Gateway 0.7's createReplicateMediaGateway, approve, enqueue and runWorker calls. It checks visible account terms, supported single-output models, Blob streaming, worker settings and approval fields. Review unresolved dynamic settings on the host. Verify contract coverage with the provider, use separate tenant budgets and keep credentials and encryption keys outside source.

See [Agent recovery](docs/agent-review.md#runtime-and-operator-recovery-in-doctor-068) for driver spend, scoped operator grants and compensation checks in Doctor 0.68.

Doctor 0.69 adds [Sandbox grant and isolation checks](docs/agent-review.md#sandbox-03-and-agent-046) for direct imports and the Agent facade.

## Managed Linux Sandbox

Install @absolutejs/agent-sandbox 0.4.0 directly. Run
`absolute-doctor --agent-sandbox --host --fix --dry-run` as the supervisor
to preview private state provisioning in ~/.absolutejs-sandbox. Use --fix
to install the verified helper and load the signed offline Docker image.
Repeat with --host alone for a live disposable identity check. Select
--gvisor to require runsc or --kernel /absolute/path --sha256 DIGEST for
Linux x64 KVM. Verify the digest independently. The explicit host action
uses Doctor's pinned runtime. It skips project repairs and provider execution.
Check custom roots and images using the Sandbox host API. Ordinary scans
and generic repairs do not provision runtimes.

Use `absolute-doctor --agent-memory --production` for Memory 0.3 or
`absolute-doctor --agent --production` for Agent 0.48. Review the migration
guide before enabling writers. Source checks cannot establish whether an
external index durably rejects delayed writes after erasure.

Doctor 0.72 checks Inbox 0.5 and Agent 0.49 delivery configuration. See the [Agent review guide](docs/agent-review.md) for offline migration requirements.

## Sync 4.5 and RAG 0.40

Run `absolute-doctor --sync --production` and `absolute-doctor --rag --production`
from the consuming project. Remove polling startSeq, configure durable checkpoints
and move file snapshot managers to offline migration or synthetic tests. Doctor
checks literal factory wiring, protection callbacks, retry limits and receiver
settings. Dynamic values require review. Verify live permission, evidence,
atomic storage and receiver deduplication in the host's own recovery drills.

## Schedule review in 0.89

Run `absolute-doctor --queue --sync --rag --production` with the packages
installed in your project. Queue 0.14.1 includes its own provider for wake
schedulers and managed claims. Production review also warns on the Sync cron
plugin and RAG local timers or enqueue-only schedules. Managed tasks need
tenant, id and configuration, a verified lookup for Sync, and live job
authorization for separate RAG workers. Exercise cancellation, lost replies
and replica contention with real stores before cutover.

## Strict scheduling in 0.90

For critical work run `absolute-doctor --queue --require-managed-schedules`.
The flag implies production review. It also works with `--all`. For the JS API
pass `requireManagedSchedules: true` to runDiagnostics with Queue selected.
Ordinary checks keep local scheduling warnings.

Strict review fails on local Queue wakes, synthetic stores, Sync timers,
legacy RAG triggers and RAG's separate handoff. Put enqueue on the Queue
scheduler and call scheduler.processJob from the consumer. Require a direct
Queue dependency at 0.15 or newer and at least one visible managed scheduler.
Use createPostgresScheduleStore, explicit agency with durable set to true,
client, tenant, actor, executor and effects, a task and visible authorization
and review functions. createSchedulePolicy can supply authorization.

This gate checks visible source wiring. It cannot validate runtime values,
prove that an Agency journal survives restart or follow arbitrary wrappers.
Custom stores and unresolved factories need independent review and do not
satisfy the strict gate. Check receipts, policies and checkpoints separately.

## Protected Queue jobs in 0.91

Use Queue 0.16 with a durable job journal and live authorization. Run
`absolute-doctor --queue --production` to check visible factories. The Queue
provider reports missing protection, removed runHandlerOnce calls, synthetic
journals and explicit retry-safe modes. Dynamic settings need host review.

Capture worker.diagnostics() and store.recoveryReport(id) separately from
trusted live instances. Pass each as a private local file to
`absolute-doctor --queue --evidence /absolute/path/to/report.json`.
The interruption counter is historical. A held, expired, pending, canceled
or synthetic job cannot establish completion. A current protected job report
must show a verified receipt. Inspect the provider independently before
confirming or authorizing another attempt. Keep tenant identifiers and
provider credentials out of reports.

### Queue and Agency

For Queue 0.16.1 Agency jobs, collect a fresh store.recoveryReport(id)
under an authorized host identity. This performs read-only verification
against Agency and the receiver. Pass the JSON to absolute-doctor --queue
--production --evidence <file>. An unresolved attempt or mismatched
receipt fails the check. A trusted host must supply the evidence. Doctor
does not contact providers or approve retries.

### Approved provider requests

With Queue 0.16.2 use a fresh managed queue recoveryReport(id) as local
--evidence for --queue --production. This checks current provider agreement
without sending request content to Doctor. Expiration and revocation block
new dispatch. Unresolved attempts need review. A verified completion remains
valid if separate read access confirms it. Reviewed erasure is historical
and reports a warning. Never resubmit to recreate missing evidence.

For Deploy 0.39 use --deploy --production --evidence with a fresh private deployment-readiness report. Declared migrations need verified backup, restore, reconciliation, revision and both canary results. A report is diagnostic only. Deploy rechecks protected authority at activation.

## Recovery evidence

Run the installed CLI with --recovery --evidence report.json on a report from createRecoveryAuthority(...).inspect(target) or projectRecovery(...).inspect(target) within one minute. Missing, expired or invalid evidence fails. With --deploy --evidence readiness.json, unhealthy enrolled recovery warns for an explicit no-migration deployment and blocks a migration. Reports are host diagnostics. Always recheck signed receipts through the live authority for release decisions.

### Recovery 0.3

Use `--recovery --evidence report.json` on a fresh managedProject inspection. Doctor validates contract 2 timestamps for the latest daily restore, retention scan, weekly exercise and offline key review. Obtain reports directly from a trusted controller. Doctor does not authenticate arbitrary JSON or contact the vault. Migrate legacy archives and establish a new baseline before rollout.

### Private Recovery fleet checks

Pass the fresh JSON output of Recovery 0.4 operator_fleet.py inspect to Doctor with --recovery --evidence report.json. A recovery-fleet report must identify three distinct private workers with encrypted disks, isolated restore verification and recent independent challenge confirmation. Doctor validates the submitted report offline. Obtain it through your trusted operator channel. Keep the separate recovery-readiness evidence check for backup protection and migration admission.

### Return to service

Use --recovery --evidence report.json with a fresh recovery-cutover report from the Recovery 0.5 controller. Doctor checks the reported scope, operation, revision, comparison, single writer and chronology. The duration measures time to verified write service and the snapshot interval measures backup age at incident. Obtain the report from an authenticated controller. Neither duration proves how many rows were lost. Continue to check recovery-readiness independently.

### Provider source checks

From Doctor 0.147.0, a contract 1 provider can call
`context.reviewSource(targets, inspect)` without bundling a parser or adding a
runtime dependency. Each target specifies an exact import `from`, factory `name`
and optional list of returned `methods`. The callback receives a static review
and the `absent` and `unknown` sentinels. Check dynamic values separately.
Use constant field names and messages so credentials stay out of reports.
A provider can return a skip with upgrade guidance when the helper is absent.
The host limits discovery to the selected package installation and passes
production mode to the review. See [provider tests](tests/providers.test.ts).

## Opt-in Bun compiler review

The standalone CLI can inspect a trusted entry point with Bun 1.5 or read a
saved compiler report offline. Ordinary diagnostics, package builds and
`--all` do not start compiler analysis.

~~~sh
absolute-doctor --compiler --entry src/server.ts
bun check --no-script --aot --explain=json ./src/server.ts >before.ndjson
absolute-doctor --compiler --entry src/server.ts --baseline before.ndjson --json
absolute-doctor --compiler --evidence before.ndjson
~~~

The live check uses the current Bun executable, bypasses the package's
`check` script and stops after two minutes. Run it only on trusted projects.
It checks compilation without starting the entry point or building a binary.
For saved reports, capture stdout from a successful command. Keep the raw
file private because it may include source code. An offline review cannot
authenticate the compiler, its exit status or the build output.

The summary counts first-party warnings and dynamic calls, then shows at
most ten first-party locations with loop warnings first. Suggestions come
from Doctor's fixed list. Source text, compiler messages and absolute paths
are omitted. A positive baseline delta means the count increased. Compare
the same project, flags and toolchain, and measure changes before adopting a
suggestion. Compiler warnings alone are advisory.

The reader expects Bun 1.5 summary and cause records, with up to 128 MiB
per report and 1 MiB per line. Truncated or unrecognized input fails closed.
Exit 1 indicates a failed check or a reported compiler error. Exit 2 indicates
invalid input or an unavailable report.
