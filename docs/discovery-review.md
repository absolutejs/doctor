# Discover and Engagement

Doctor 0.18 and AbsoluteJS beta.535 accept `--discover` and `--engagement`.
Use `--json` to separate configuration failures from advisory warnings.
The checks do not execute project code or consume provider credits.

## Finding contacts

Discover 0.3.4 describes both contact functions with `optionsArgument` set
to 1. Their first argument is the search request. Doctor reads the second
argument for dependencies and does not report company names or prompts.

The [consumer](../tests/replica-consumer.mjs) checks GitHub as a recognized people source and warns on GLEIF alone.
A dataset needs `findPeople` for contacts. GLEIF 0.0.4 only provides
company lookup, so it cannot supply contacts alone. Combine a people source
with GLEIF or provide `extract` and one of `search`, `searchEvidence` or
`research`. An Engagement source has a different contract. Use an explicit
adapter to convert it before passing it to Discover.

Doctor warns about missing paths and query budgets outside 1–5. It rejects
obviously invalid callbacks and malformed lists. Dynamic choices and
unverified dataset capabilities remain unresolved. For live behavior,
use `discoverContactsWithEvidence` to distinguish empty, partial and
unavailable results. Count failures by stage using the existing
`onDiagnostic` hook. Keep errors and contact data private.

## Checking provider inputs

Engagement 0.0.14 lists Apollo 0.0.20 and Moltsets 0.0.3 as compatible
constructors. Doctor checks nonblank API keys, injected fetch callbacks,
Apollo's optional base URL and the positive integer Moltsets timeout.
Moltsets also rejects whitespace in keys. Standard environment keys are
checked only when a direct reference selects them. Presence cannot prove
validity, quota, permissions or rate-limit state. Explicitly selected
providers can also be checked with `--engagement-apollo` or
`--engagement-moltsets`.

Run `bun tests/replica-consumer.mjs` after building Doctor. This test installs
packed packages, passes inert fixtures through the CLI and checks redaction.
