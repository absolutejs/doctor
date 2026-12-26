# Tooling prerequisites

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
