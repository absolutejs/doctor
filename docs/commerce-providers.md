# Commerce providers in Doctor 0.146

Each adapter below exports its own contract 1 provider at `./diagnostics`. Use `absolute-doctor --commerce-stripe --production` or substitute the corresponding package flag. Run `absolute-doctor --all --production` for the project. Install Doctor 0.146.0 or later to retain shared checks alongside the providers. The adapters bundle their scanner only into the diagnostics entry point. They do not need a runtime Doctor dependency.

A provider inspects source locally. It reports invalid static inputs, skips unresolved values and flags incomplete scans. It does not execute application code, verify credentials or run a service health check. A passing finding applies to the selected fields. Keep production keys outside source.

| Package flag | First provider release | Checks and fixes | npm provenance |
| --- | --- | --- | --- |
| `--commerce-customcat` | 0.6.20-beta.12 | Set an API key, positive catalog timeout and callable effect provider factories. Avoid blank or dot path order IDs. Submit an external ID and nonempty lines. | [Record](https://search.sigstore.dev/?logIndex=4617960348) |
| `--commerce-dubow` | 0.2.0-beta.5 | Use positive user, contact and customer IDs, a password and a ship method. Use a decimal order ID without leading zeros. Enable the client sandbox before submitting sandbox orders. | [Record](https://search.sigstore.dev/?logIndex=4617961696) |
| `--commerce-easypost` | 0.19.19-beta.8 | Supply a key, shipment and rate IDs for labels, a tracking number for tracking, and positive ounce weight and inch dimensions for rate and cheapest-label requests. | [Record](https://search.sigstore.dev/?logIndex=4617962669) |
| `--commerce-nmi` | 0.1.0-beta.5 | Use an HTTPS gateway origin without credentials, path, query or fragment. Select supported profile features. Configure query access and a query key for transaction and settlement lookups and supply a reference. | [Record](https://search.sigstore.dev/?logIndex=4617963737) |
| `--commerce-stripe` | 0.25.1-beta.29 | Set a secret key and at least one webhook signing secret for payments. Register an HTTPS endpoint with events. Supply subscription IDs, refund session IDs, idempotency keys and positive whole cents for partial refunds. | [Record](https://search.sigstore.dev/?logIndex=4617965207) |

## Scope and compatibility

The [inventory](census-exports.json) and [tracker](completeness.md) distinguish factories and returned methods from other public exports. The review excludes error constructors, pure parsers, serialization, validation and normalization helpers, signature verification results, browser elements, dispute reconciliation and live provider responses. Confirm permissions, actual sandbox routing, shipment contents, carrier availability, settlement and payment state in deployment tests. The [fulfillment](fulfillment-review.md) and [payments](payments-review.md) guides describe additional shared rules.

The [adapter release](https://github.com/absolutejs/commerce-adapters/actions/runs/52439765106) built the five beta archives from [PR 10](https://github.com/absolutejs/commerce-adapters/pull/10). Local builds used Bun 1.4.2 and passed all five package gates including [69 examples](https://github.com/absolutejs/commerce-adapters/blob/b162283c7ed39c4b9c092165d4b116bb855e4869/diagnostics/check.ts). The CI archives matched the local builds byte for byte. The [inventory pins](coverage.json) include the SHA-512 digests.

Run `bun run build` and `bun tests/commerce-providers-consumer.mjs`. The [consumer](../tests/commerce-providers-consumer.mjs) installs Commerce 0.40.1-beta.91, Execution 0.18.2 and Stripe 22.0.0, loads the installed providers, and exercises [valid, broken and dynamic cases](../tests/commerceProviderCases.json). It checks host and provider findings together under production flags and guards against disclosure of fixture secrets. The [census fixture](../tests/census-fixture.mjs) also checks peer ranges and the set of discoverable providers. For earlier versions run `bun tests/commerce-consumer.mjs`.

## Release verification

All five npm beta tags resolved to the versions above. Each downloaded tarball matched both the local build and the GitHub Actions archive byte for byte. The installed providers passed the 24 selected examples with valid, broken and dynamic inputs. The full runtime consumer exercised all 19 pinned providers.

[Doctor 0.146.0](https://github.com/absolutejs/doctor/commit/fc7b42e0e566ca6364b24452e2ecf67f34cfced3) passed 658 local tests and [Linux, macOS and Windows CI](https://github.com/absolutejs/doctor/actions/runs/52440839498). The [publication workflow](https://github.com/absolutejs/doctor/actions/runs/52440839566) generated [signed npm provenance](https://search.sigstore.dev/?logIndex=4618107170). CI built the archives independently. The byte comparisons establish that the locally tested packages match the artifacts from CI.

The npm `latest` tag resolved to Doctor 0.146.0. Its 166-file archive matched the local and CI tarballs byte for byte. See [coverage.json](coverage.json) for the registry integrity value. Reproduce the published consumer checks with `DOCTOR_SPEC=0.146.0 bun tests/commerce-providers-consumer.mjs` and `DOCTOR_SPEC=0.146.0 bun tests/census-runtime-consumer.mjs`.
