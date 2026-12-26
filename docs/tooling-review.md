# Tooling prerequisites

Doctor 0.136 also [checks installed commands and companion files](census-audit.md) for Angular Check, Vue Check, BVM and Doctor.

## Angular Check and Vue Check

Doctor can check the installed Bun and peer versions without compiling the
application. Both manifests declare empty settings and no wiring. The
project's type-check command owns template errors, compiler options and
module resolution. Run it separately with the project's actual tsconfig.

| Direct dependency | Doctor selector | Required peers |
| --- | --- | --- |
| angular-check 0.1.3 | `--angular-check` | TypeScript >=5.9.0 and @angular/compiler-cli >=22.2.0 <23.0.0 |
| vue-check 0.4.1 | `--vue-check` | TypeScript >=5.0.0 |

Both require Bun >=1.4.4. With Doctor 0.130.0, isolated consumer fixtures
using the local package and manifest files returned exit 1 without the
listed peers. Angular Check reported two missing peers and Vue Check one.
Adding package metadata for TypeScript 5.9.3 and Angular compiler CLI
22.2.0 produced exit 0 for both selectors. The fixtures exercised version
resolution only. Neither compiler ran.

To repeat, declare one checker as a direct dependency, install it with
the listed peers and run `absolute-doctor` with its selector and `--json`.
Compare with an isolated fixture that omits the peers, including any
hoisted copies. Inspect the runtime and peer results separately.

## CLI and Demo

Use Doctor 0.131.0 or later for the CLI and Demo checks.

- `absolute-doctor --cli` inspects `defineConfig`. A secrets-only project
  can omit deployments. Each visible stage needs a unique name, a nonblank
  remote path and a target factory. A duplicate name can send an operation
  to the first matching stage. Confirm the resolved host, access rights
  and file permissions separately before any remote operation.
- `absolute-doctor --demo` checks the root and `/voiceover` exports.
  ElevenLabs and Deepgram Aura need an API key and output directory.
  Aura accepts 8000, 16000, 24000 or 48000 Hz. Voice TTS takes an adapter
  with an open method. Verify credentials, directory access, browser
  dependencies and FFmpeg on the recording host.

Dynamic options can produce a skip. No target factory runs and no narration
is requested. The [source tests](../tests/tooling.test.ts) exercise invalid
and unresolved values.

## Package-owned providers

- `absolute-doctor --changelog` compares local release history with the package
  identity and version. A mismatch warns. Run the package's own release gate
  for registry comparison and pending entries.
- `absolute-doctor --manifest` checks the declared contract, module and JSON
  export targets and serialized identity. A mismatched identity warns.
  A consumer import test still needs to exercise the published module.

Both providers skip undeclared projects when focused. Metadata-only mode
omits provider execution. The [packed consumer](../tests/tooling-consumer.mjs)
checks both identity outcomes against the installed providers.

## BVM and Doctor

The BVM npm launcher has no app settings. Its runtime selection depends
on shell overrides, ancestor version files, package engines and the user's
default. Doctor checks the running Bun against package requirements.
Check the actual selected version in the target shell with `bun --version`.

Doctor itself has no application settings in its manifest. Verify the
installed CLI through `absolute-doctor --list --json` and the
[packed CLI smoke test](../tests/packed.mjs). The tooling consumer checks
discovery of both packages without running BVM or invoking Doctor recursively.

## Release verification for Doctor 0.131.0

The [release commit](https://github.com/absolutejs/doctor/commit/39c75642367ddd090ee680e6e87c6ce29c78d65f)
passed 191 local tests and the [Linux, macOS and Windows checks](https://github.com/absolutejs/doctor/actions/runs/51883062342).
The [publish workflow](https://github.com/absolutejs/doctor/actions/runs/51883062363)
rebuilt the package and published with [signed provenance](https://search.sigstore.dev/?logIndex=4590672946).
The local and CI tarballs matched byte for byte. Their SHA-512 digest matches
the npm integrity value recorded in [coverage.json](coverage.json).
