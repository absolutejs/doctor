# Offline contract review in Doctor 0.136

At 0.136 the [tracker](completeness.md) separated the 61 detailed integration audits from 204 packages with verified offline contracts. Follow **Rules** to the implementation for a package. A leading `#` marks a root export and `/client#` marks an export from the client subpath. For existing checks, see the individual [package guides and tests](reviews.md).

The [later package reviews](census-providers.md) and [release index](provider-releases.md) track the subsequent provider rollout. This page records the baseline.

## What Doctor checks

- **175 packages** share a [validator](../src/declaredOptions.ts) with [individual rules](../src/censusContracts.ts) for 435 public calls and 2,307 option fields. For example, a string timeout on `createA2aClient` fails. Pass a number. Doctor checks visible scalar types, string choices and callbacks at the recorded version. The validator ignores omitted fields and other versions. Unresolved values defer to runtime. Existing semantic checks still apply.
- **Nine packages** have [explicit checks](../src/censusChecks.ts) across 21 calls. Expo Auth checks redirect and issuer URLs, storage names and native adapters. Eden checks page bounds and warns about production write deadlines. Recovery checks plan identity, distinct keys and durable schedules. Doctor checks its own options. The three Sync text replicas, Engagement and Dispatch Push Postgres check positional arguments. [Examples](../tests/censusCases.ts) show valid and broken inputs.
- **Three Agent Exchange packages** exercise [existing checks](../src/exchange.ts) for a Google constant used as a function, Microsoft tenant identifiers and destination registration.
- **Three additional CLI packages and Doctor** check [installed files](../src/installedCommands.ts). Reinstall incomplete packages. Enable optional dependencies for BVM's matching platform binary. The check never launches the command or compiles an application.
- **14 packages** own their diagnostics. The [runtime fixture](../tests/census-runtime.mjs) loads the installed providers in an isolated consumer. Attest checks issuer configuration, Audit and Logs check sinks, Compliance checks classification, Consent checks categories, Health checks timeouts, Incidents checks delivery storage, Queue checks concurrency, Reliability checks a transaction runner, SLO checks sample size and Compute checks native task configuration. Isolated JSC reports its backend. Manifest and Changelog compare matching and mismatching project identities.

## Evidence and remaining work

The [packed fixture](../tests/census-fixture.mjs) checks 204 staged package manifests, 459 broken source examples and 1,167 simulated peer outcomes across 182 packages. The [unit tests](../tests/census.test.ts) cover valid, invalid and dynamic field values and pin changes. The runtime fixture also exercises Expo with mocked native dependencies, Eden with a local fetcher, Recovery with temporary keys and Doctor with invalid flags.

These checks cover selected entry points. To promote a row to detailed sign-off, compare the [callable inventory](census-exports.json) with the selected calls, resolve missing types and wildcard paths, inspect returned client methods and test cross-field behavior at runtime. Doctor 0.137 adds [detailed Voice audits](voice-review.md) for the host and 17 adapters, bringing detailed sign-offs to 79. Doctor 0.138 adds [Auth, Expo and Twilio](auth-review.md), bringing the total to 82 detailed audits. The original 204-package fixture continues to cover them. Live calls, device permissions, secure storage, service credentials and database durability require deployment tests. An offline pass cannot establish those properties.

## Repeat the review

From the repository root with development dependencies installed, run the following in a trusted checkout. Archive staging verifies npm SHA-512 pins. The runtime fixture installs and executes package code.

```sh
set -e
inventory=$(python3 -B scripts/integrationArchives.py --remaining)
node scripts/integrationExports.mjs "$inventory" --remaining
stage=$(mktemp -d /tmp/doctor-census-XXXXXX)
bun -e 'import rows from "./docs/coverage.json"; console.log(JSON.stringify(Object.fromEntries(rows.map(({name,version,integrity})=>[name,{version,integrity}]))))' > "$stage/input.json"
python3 -B scripts/archives.py "$stage" "$stage/input.json"
bun run build
bun test tests/census.test.ts tests/renown.test.ts
bun tests/census-consumer.mjs "$stage"
bun tests/census-runtime-consumer.mjs
bun scripts/completeness.ts --check
bun scripts/reviews.ts --check
```

Review changes to [selected exports](../scripts/censusSelection.json), generated rules, pins and fixtures before recording a new baseline with `bun scripts/censusAudits.ts --record`. Regenerate both trackers and rerun the tests. The [fingerprints](census-audit.json) detect changes in pins, inventories, probe results and selected contracts. They do not authenticate builds or test execution.

## Release verification

[Release commit 2bb6c1d](https://github.com/absolutejs/doctor/commit/2bb6c1d9bb1c73367fc6d5a50adce8f97badf7c1)
passed 450 local tests and [CI](https://github.com/absolutejs/doctor/actions/runs/51898847613).
The [trusted publisher](https://github.com/absolutejs/doctor/actions/runs/51898847634)
rebuilt the package and recorded [signed provenance](https://search.sigstore.dev/?logIndex=4591412654).
The first local pack contained two stale Renown build outputs. A clean build
matched the GitHub artifact byte for byte and passed the packed smoke test,
both census fixtures, the 61-package integration suite and Voice readiness
with 19 adapter factories.

The public npm tarball matched the clean build and GitHub archive byte for
byte. Its SHA-512 digest is recorded in [coverage.json](coverage.json).
With `DOCTOR_SPEC=0.136.0`, fresh installs passed the two census fixtures
above, the 61 integration manifests, 145 import pairs, 39 client method
pairs and the Voice host, readiness and 19 adapter factory tests.
