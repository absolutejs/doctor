# Diagnostics

Browser capture needs a project name. Zero console or network entries disables retention of that entry type. For body capture supply an allow callback and review request and response settings. Review each preserved query value before using production traffic. Header propagation changes requests and can affect caching. Static checks cannot establish consent or guarantee redaction.

Support Mode needs a diagnostics instance and a nonblank reason. Configure a submit function before sending. A zero recording duration disables the automatic stop. A recording deadline and bundle expiry are independent.

The worker channel uses a job ID of 1 to 96 letters, digits or `_.:-`. The terminal reserve consumes one message attempt and must fit both byte budgets. Use `emitTerminal` explicitly. The run lifecycle records assertion status separately from process exit. A nonzero exit can interrupt an otherwise completed run. Resource budgets are sampled and can miss peaks.

## Verification

[Runtime 0.7.2](https://github.com/absolutejs/diagnostics/commit/672a912a1df76ab78bb5269ccfb4b0053920e821) fixed three failing regressions. Discard during context collection previously allowed a stale submission. Late transport completion could change an idle controller to sent. Invalid entry counts could leave the trimming loop unable to finish. The runtime rejects invalid counts and separates a stopped session from an immediate restart. Discard cannot retract a request that already reached the transport.

[The build](https://github.com/absolutejs/diagnostics/actions/runs/52468429678) matched the local archive with integrity `sha512-ctOXbc3ciN7dB3N1MYwYUb/d7ZWxT/Yr9lU5dYEQM5hXhnenga9vV8MGL/4Q58PiASZPR8kFYpCCyCkRJeQX7w==`. The 65 package tests included browser checks using happy-dom.

Replay the [separate provider release](provider-releases.md) with `bun tests/deep-audits.mjs diagnostics`. The [installed consumer](../tests/diagnostics-consumer.mjs) uses synthetic support data, a mock transport and an in-process worker channel. It covers discard, redaction, terminal reserve delivery, budget exhaustion and process exit. No support data leaves the fixture.
