# Diagnostic completeness

Resume with [audits in progress](#in-progress), then the [integration queue](#integration-queue) and the remaining census. The [review tracker](reviews.md) records baseline evidence. Sign-off here applies only to the documented offline scope.

- [In progress](#in-progress) — 0
- [Integration queue](#integration-queue) — 0
- [Remaining census](#remaining-census) — 204
- [Signed off](#signed-off) — 61

## Completion criteria

For each pin, inventory public entry points and options, trace package-specific checks, document intentional exclusions, exercise dependency compatibility and production behavior, and test valid, broken, dynamic and boundary inputs. Include fixes and runtime limits in the guide. Record the handler, test, scope, compatibility and limits in [completeness.json](completeness.json). Keep a concrete next task until those steps are done. Changed pins, CLI probes, registered imports or client methods reopen the audit. The client column lists registered method checks separately from the source probe.

The [integration inventory](integration-exports.json) lists callable exports and constructors from pinned type declarations. Queue examples show exports without a registered integration check. Some are pure helpers. Inspect returned methods, wildcard paths and unresolved types manually. Source counts come from the [probe](coverage.md) and do not measure completeness.

## In progress

| Package | Pin | Existing evidence | Client methods | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- | --- |

## Integration queue

| Package | Pin | Existing evidence | Client methods | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- | --- |

## Remaining census

| Package | Pin | Existing evidence | Client methods | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- | --- |
| a2a | 0.6.0 | 7 source entries | — | — | Inventory configuration, dependencies and host checks |
| agency | 0.9.2 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent | 0.53.0 | 100 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-conformance | 0.17.0 | 25 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-control | 0.8.1 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-discovery | 0.3.0 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange | 0.8.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-a2a | 0.4.3 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-broker | 0.5.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-browser | 0.3.6 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-destinations | 0.4.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-discovery | 0.1.6 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-email | 0.7.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-google | 0.2.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-http-destination | 0.3.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-local | 0.3.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-mandate-stores | 0.3.1 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-mandate-webcrypto | 0.3.3 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-microsoft | 0.2.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth | 0.4.4 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth-stores | 0.2.3 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth-webcrypto | 0.2.6 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-permissions | 0.3.3 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-postgres | 0.4.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-provider-conformance | 0.4.4 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-secure-messaging | 0.4.3 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-secure-messaging-stores | 0.3.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-exchange-webauthn | 0.7.3 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-inbox | 0.5.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-memory | 0.3.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| agent-reputation | 0.5.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-runtime | 0.4.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-sandbox | 0.4.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| agent-trust | 0.3.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| agents-mcp | 0.3.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| ai | 0.15.3 | 25 source entries | — | — | Inventory configuration, dependencies and host checks |
| ai-gateway | 0.7.0 | 7 source entries | — | — | Inventory configuration, dependencies and host checks |
| angular-check | 0.1.3 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| artifacts | 0.9.0 | 11 source entries | — | — | Inventory configuration, dependencies and host checks |
| attest | 0.3.1 | Provider | — | — | Inventory configuration, dependencies and host checks |
| audit | 0.3.1 | Provider | — | — | Inventory configuration, dependencies and host checks |
| audit-postgres | 0.4.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| audit-s3 | 0.2.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| auth | 0.119.0 | 16 source entries | — | — | Inventory configuration, dependencies and host checks |
| auth-expo | 0.0.10 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| auth-twilio | 0.4.2 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| autoscaler | 0.4.0 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| beacon | 0.7.0-beta.60 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| billing | 0.27.0 | 20 source entries | — | — | Inventory configuration, dependencies and host checks |
| blob | 0.10.2 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| bvm | 0.1.7 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| changelog | 0.10.6 | Provider | — | — | Inventory configuration, dependencies and host checks |
| chat-slack | 0.2.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| cli | 0.3.0-beta.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce | 0.40.1-beta.85 | 39 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-barcode-adapter-browser | 0.1.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce-barcode-adapter-zpl | 0.1.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce-barcodes | 0.1.1 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-customcat | 0.6.20-beta.9 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-dubow | 0.2.0-beta.3 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-easypost | 0.19.19-beta.6 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce-machines | 0.3.0-beta.5 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce-nmi | 0.1.0-beta.3 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-operations-procurement | 0.2.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-resend | 0.19.19-beta.6 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| commerce-square | 0.1.0-beta.5 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| commerce-stripe | 0.25.1-beta.26 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| compliance | 0.14.0 | Provider | — | — | Inventory configuration, dependencies and host checks |
| compute | 0.13.1 | Provider | — | — | Inventory configuration, dependencies and host checks |
| consent | 0.3.1 | Provider | — | — | Inventory configuration, dependencies and host checks |
| crm | 0.0.10-alpha.14 | 9 source entries | — | — | Inventory configuration, dependencies and host checks |
| dataset-github | 0.0.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| dataset-gleif | 0.0.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| dataset-sec-edgar | 0.0.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| demo | 0.0.1-beta.3 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| deploy | 0.40.1 | 8 source entries | — | — | Inventory configuration, dependencies and host checks |
| devices-capacitor | 0.8.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| devices-expo | 0.0.15 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| diagnostics | 0.6.3 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| discover | 0.3.4 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch | 0.14.1 | 26 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-apns | 0.5.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| dispatch-aws-end-user-messaging | 0.5.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-fcm | 0.5.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-infobip | 0.5.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-postmark | 0.3.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| dispatch-push-postgres | 0.7.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-resend | 0.10.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-sinch | 0.7.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-smsboosting | 0.5.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-telnyx | 0.7.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-twilio | 0.10.0 | 9 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-vonage | 0.6.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| dispatch-whatsapp-cloud | 0.3.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| doctor | 0.134.0 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| documents | 0.3.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| eden | 0.3.3 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| egress | 0.4.2 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| email | 0.15.0 | 16 source entries | — | — | Inventory configuration, dependencies and host checks |
| engagement | 0.0.14 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| engagement-apollo | 0.0.20 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| engagement-moltsets | 0.0.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| errors | 0.12.6 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| errors-postgres | 0.5.1 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| esign | 0.1.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| execution | 0.18.0 | 13 source entries | — | — | Inventory configuration, dependencies and host checks |
| git | 0.32.2 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| health | 0.7.0 | Provider | — | — | Inventory configuration, dependencies and host checks |
| http | 0.1.0 | 8 source entries | — | — | Inventory configuration, dependencies and host checks |
| incidents | 0.3.0 | Provider | — | — | Inventory configuration, dependencies and host checks |
| isolated-jsc | 0.16.1 | Provider | — | — | Inventory configuration, dependencies and host checks |
| linked-providers | 0.1.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| logs | 0.4.0 | Provider | — | — | Inventory configuration, dependencies and host checks |
| manifest | 0.10.2 | Provider | — | — | Inventory configuration, dependencies and host checks |
| mcp | 0.38.0 | 15 source entries | — | — | Inventory configuration, dependencies and host checks |
| media | 0.0.1-beta.30 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| meeting | 0.0.1-beta.18 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| meeting-discord | 0.0.1-beta.19 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| meeting-recall | 0.0.1-beta.17 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| metering | 0.10.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| metrics | 0.8.1 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| observability | 0.10.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| onchain | 0.1.4 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| onchain-base | 0.0.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| outcomes | 0.4.1 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| policy | 0.6.0 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| pwa | 0.21.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| queue | 0.16.2 | Provider | — | — | Inventory configuration, dependencies and host checks |
| queue-postgres | 0.3.4 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| queue-redis | 0.2.2 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| rag | 0.40.1 | 36 source entries | — | — | Inventory configuration, dependencies and host checks |
| rag-pinecone | 0.1.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| rag-postgres | 0.1.1 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| rag-sqlite | 0.0.15 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| rate-limit | 0.10.3 | 12 source entries | — | — | Inventory configuration, dependencies and host checks |
| recovery | 0.5.0 | Report | — | — | Inventory configuration, dependencies and host checks |
| reliability | 0.2.4 | Provider | — | — | Inventory configuration, dependencies and host checks |
| replay | 0.6.1 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| router | 0.12.2 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| rules | 0.1.2 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| runtime | 0.9.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| secrets | 0.13.0 | 12 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging | 0.11.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation | 0.2.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-delivery | 0.2.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-https | 0.1.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-mimi | 0.0.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-webcrypto | 0.0.4 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-postgres | 0.5.2 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-redis | 0.6.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| secure-messaging-store-conformance | 0.3.3 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-transfer | 0.5.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-transfer-local | 0.4.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-transfer-s3 | 0.4.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| secure-transfer-webcrypto | 0.1.5 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| slo | 0.2.0 | Provider | — | — | Inventory configuration, dependencies and host checks |
| stock-images | 0.3.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| stock-images-pexels | 0.2.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| stock-images-unsplash | 0.2.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync | 4.11.0 | 46 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-automerge | 0.0.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync-bus-pg | 0.4.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-bus-redis | 0.3.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-capacitor | 0.10.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-expo | 0.1.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-loro | 0.0.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-chat | 0.3.0 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-comments | 0.9.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-counters | 0.3.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-digest | 0.5.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-favorites | 0.6.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-mentions | 0.5.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-notifications | 0.7.2 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-presence | 0.8.0 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-triage | 0.7.0 | 4 source entries | — | — | Inventory configuration, dependencies and host checks |
| sync-pack-utils | 0.1.8 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync-pubsub | 0.1.2 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| sync-yjs | 0.1.3 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| telemetry | 0.5.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice | 0.16.0 | 211 source entries | — | — | Inventory configuration, dependencies and host checks |
| voice-assemblyai | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-azure | 0.2.7 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| voice-cartesia | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-deepgram | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-elevenlabs | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-gemini | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-gladia | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-google-speech | 0.2.7 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| voice-lmnt | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-neets | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-openai | 0.3.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-openai-whisper | 0.3.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-playht | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-rime | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-smallest | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-soniox | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-speechmatics | 0.2.7 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| voice-tester | 0.0.4-beta.8 | 3 source entries | — | — | Inventory configuration, dependencies and host checks |
| vue-check | 0.4.1 | Metadata | — | — | Inventory configuration, dependencies and host checks |
| vulnerabilities-postgres | 0.10.0 | 2 source entries | — | — | Inventory configuration, dependencies and host checks |
| vulnerabilities-worker | 0.3.0 | 1 source entry | — | — | Inventory configuration, dependencies and host checks |
| wallet | 0.14.0 | 9 source entries | — | — | Inventory configuration, dependencies and host checks |
| wallet-stripe | 0.7.1 | 5 source entries | — | — | Inventory configuration, dependencies and host checks |
| webmcp | 0.5.0 | 6 source entries | — | — | Inventory configuration, dependencies and host checks |

## Signed off

| Package | Pin | Existing evidence | Client methods | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- | --- |
| absolute | 0.20.0-beta.594 | 1 source entry | `createApiClient.delete`, `createApiClient.get`, `createApiClient.patch`, `createApiClient.post`, `createApiClient.put` | [Guide](integration-audit.md) · [absolute](../src/integrationInputs.ts#L58) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | API client fetch, headers, base URL and five HTTP verbs |
| admin | 0.3.2 | 1 source entry | — | [Guide](integration-audit.md) · [admin](../src/integrationInputs.ts#L99) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Static roles and site capabilities |
| analytics | 0.1.3 | 2 source entries | — | [Guide](integration-audit.md) · [analytics](../src/integrationOptions.ts#L13) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Schema dimensions, privacy, cohort limits and quantiles |
| arazzo | 0.1.7 | 4 source entries | — | [Guide](priority-review.md) · [arazzo](../src/serviceOptions.ts#L126) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Projection, OAuth scopes, bounded discovery and workflow authorization |
| attach | 0.1.0-beta.2 | 5 source entries | — | [Guide](priority-review.md) · [attach](../src/serviceOptions.ts#L73) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Provider options, file rules, download and script origins |
| attribution | 0.3.5 | 3 source entries | — | [Guide](integration-audit.md) · [attribution](../src/integrationOptions.ts#L29) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Storage, retention and Google Ads and Reddit consent |
| audience | 0.0.6 | 2 source entries | — | [Guide](integration-audit.md) · [audience](../src/integrationOptions.ts#L35) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Entity text, posts, signals and generation callbacks |
| audience-audiense | 0.0.4 | 1 source entry | `audienseSource.affinities`, `audienseSource.getAudience`, `audienseSource.overlap` | [Guide](priority-review.md) · [audiense](../src/serviceOptions.ts#L19) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Source credentials, audience references and baseline overrides |
| audit-elysia | 0.3.4 | 1 source entry | — | [Guide](priority-review.md) · [auditElysia](../src/serviceOptions.ts#L26) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Plugin hooks, actor, request IDs, exclusions and trace correlation |
| blog | 0.2.2 | 3 source entries | — | [Guide](integration-audit.md) · [blog](../src/integrationOptions.ts#L49) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Site URLs, paths, authors and post collections |
| browser-session | 0.2.5 | 6 source entries | `createBrowserSessionPool.close`, `createBrowserSessionPool.create`, `createBrowserSessionPool.inspect`, `createBrowserSessionPool.interact`, `createBrowserSessionPool.verify` | [Guide](integration-depth.md) · [browserSession](../src/browserSession.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | Pool, launcher, health, human input and access methods |
| calendar | 0.5.0 | 4 source entries | `createCalendarPublisher.publish`, `createGoogleCalendarReader.listEvents`, `createGoogleCalendarWatchClient.stop`, `createGoogleCalendarWatchClient.watchEvents` | [Guide](priority-review.md) · [calendar](../src/serviceOptions.ts#L114) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Publication identity, incremental sync, page limits and channel leases |
| chat | 0.1.2 | 1 source entry | — | [Guide](integration-audit.md) · [chat](../src/integrationOptions.ts#L81) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Delta adapter, checkpoint reads and commits |
| chat-matrix | 0.1.2 | 1 source entry | `createMatrixChatAdapter.listConversations`, `createMatrixChatAdapter.listMessages`, `createMatrixChatAdapter.readChanges` | [Guide](integration-audit.md) · [matrix](../src/integrationOptions.ts#L91) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Matrix origins, cursors and room IDs |
| collectibles | 0.1.4 | 1 source entry | — | [Guide](integration-audit.md) · [collectibles](../src/integrationInputs.ts#L124) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Seeded edition catalogs, weights, supply and attempts |
| commerce-barcodes-bwip | 0.1.0 | 1 source entry | — | [Guide](integration-audit.md) · [barcode](../src/integrationInputs.ts#L152) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Barcode formats, values, dimensions and text options |
| commerce-operations | 0.1.0 | 6 source entries | — | [Guide](priority-review.md) · [commerceOperations](../src/serviceOptions.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Vendor and webhook endpoints, tenders and reservation windows |
| commerce-operations-promostandards | 0.3.0 | 1 source entry | `createPromoStandardsAdapter.stock` | [Guide](integration-audit.md) · [promoStandards](../src/integrationOptions.ts#L96) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Supplier credentials, SOAP endpoints, mapper pairs and stock filters |
| commerce-programs | 0.2.0-beta.1 | 1 source entry | — | [Guide](integration-audit.md) · [programs](../src/integrationInputs.ts#L186) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Kit line identity, quantity and cent allocation |
| commerce-stores | 0.4.0-beta.5 | 1 source entry | — | [Guide](integration-audit.md) · [stores](../src/integrationInputs.ts#L207) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Earnings modes, basis points, costs and refunds |
| commerce-wishes | 0.2.0-beta.2 | 2 source entries | `createWishesPayment.createTokenizedCheckout`, `createWishesPayment.refundTransaction`, `createWishesPayment.verifyDecline`, `createWishesPayment.verifySale` | [Guide](priority-review.md) · [commerceWishes](../src/serviceOptions.ts#L8) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Webhook inputs, token checkout, refund and reconciliation calls |
| dbml | 0.5.2 | 1 source entry | — | [Guide](integration-audit.md) · [dbml](../src/integrationInputs.ts#L239) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Prefix grouping, table names and minimum group size |
| devices | 0.7.4 | 2 source entries | — | [Guide](integration-audit.md) · [devices](../src/integrationOptions.ts#L115) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Push permission and required adapter capabilities |
| e2ee | 0.8.2 | 1 source entry | — | [Guide](integration-audit.md) · [e2ee](../src/integrationOptions.ts#L123) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Provider identity, roles, protocols, runtimes and security declarations |
| e2ee-mls | 0.6.0 | 1 source entry | — | [Guide](integration-audit.md) · [mls](../src/integrationOptions.ts#L190) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Authentication service, clock, state protection and membership hooks |
| e2ee-webcrypto | 0.3.0 | 2 source entries | — | [Guide](integration-audit.md) · [webcrypto](../src/integrationOptions.ts#L200) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Key resolver, export flags and plaintext bounds |
| enrich | 0.1.9 | 2 source entries | — | [Guide](integration-audit.md) · [enrich](../src/integrationOptions.ts#L214) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Health exclusions, contact inputs, pattern and verifier settings |
| esign-docusign | 0.0.6 | 2 source entries | `docusignOAuth.accounts`, `docusignOAuth.authorizationUrl`, `docusignOAuth.exchangeCode`, `docusignOAuth.refresh` | [Guide](integration-audit.md) · [docusign](../src/integrationOptions.ts#L242) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Account origin, signing secrets, OAuth redirects and token calls |
| esign-dropbox-sign | 0.0.6 | 2 source entries | `dropboxSignOAuth.account`, `dropboxSignOAuth.authorizationUrl`, `dropboxSignOAuth.exchangeCode`, `dropboxSignOAuth.refresh` | [Guide](integration-audit.md) · [dropboxSign](../src/integrationOptions.ts#L263) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | API key and token precedence, test mode and OAuth calls |
| handoff | 0.2.1 | 1 source entry | `createHandoffRecorder.record`, `createHandoffRecorder.summary` | [Guide](integration-audit.md) · [handoff](../src/integrationOptions.ts#L271) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Evidence storage, observations, summaries and record fields |
| hcss | 0.1.1 | 1 source entry | `createHcssClient.costCodes`, `createHcssClient.jobMaterials`, `createHcssClient.jobs`, `createHcssClient.materialBudgets` | [Guide](integration-depth.md) · [hcss](../src/businessClients.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | HeavyJob client, request limits and four UUID methods |
| hotkeys | 0.1.2 | 2 source entries | `createHotkeyRegistry.popScope`, `createHotkeyRegistry.pushScope`, `createHotkeyRegistry.register` | [Guide](integration-audit.md) · [hotkeys](../src/packageChecks.ts#L162) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Keyboard target, registry clock, bindings and scopes |
| insights | 0.1.0-beta.8 | 3 source entries | `createBrowserTracker.track` | [Guide](priority-review.md) · [insights](../src/trackingOptions.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Drizzle handles, browser tracker, consent, storage and event properties |
| job-sources | 0.2.2 | 3 source entries | `createJobSource.list` | [Guide](integration-depth.md) · [jobSources](../src/businessClients.ts#L11) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | Board identity, regions, list and bounded transport |
| key-transparency | 0.2.2 | 1 source entry | — | [Guide](integration-audit.md) · [transparency](../src/integrationOptions.ts#L274) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Provider and view store methods, clock and evidence age |
| key-transparency-memory | 0.2.1 | 1 source entry | — | [Guide](integration-audit.md) · [memoryTransparency](../src/integrationOptions.ts#L281) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Log identity, authorization callback, clock and production use |
| machines-bridge | 0.2.0-beta.3 | 3 source entries | — | [Guide](integration-audit.md) · [bridge](../src/integrationOptions.ts#L284) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Socket and poll URLs, transport, timers and hooks |
| marketplace | 0.1.12 | 1 source entry | — | [Guide](integration-audit.md) · [marketplace](../src/integrationInputs.ts#L245) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Idempotency key presence and length |
| partnership | 0.32.1 | 1 source entry | `createCandidateLedger.entriesFor` | [Guide](integration-audit.md) · [partnership](../src/integrationOptions.ts#L325) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Candidate store, policy versions, clock and entry scope |
| performance | 0.1.1-beta.6 | 4 source entries | — | [Guide](priority-review.md) · [performance](../src/trackingOptions.ts#L15) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Route shapes, resource endpoints, timing and rollup callbacks |
| procore | 0.2.1 | 2 source entries | `createProcoreClient.contracts`, `createProcoreClient.costCodes`, `createProcoreClient.createDeliveryLog`, `createProcoreClient.deliveryLog`, `createProcoreClient.deliveryLogs`, `createProcoreClient.locations`, `createProcoreClient.projects`, `createProcoreClient.purchaseOrders`, `createProcoreClient.uploadFile`, `createProcoreClient.users`, `createProcoreClient.vendors` | [Guide](integration-depth.md) · [procore](../src/businessClients.ts#L89) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | Client, uploads, delivery logs and scoped project calls |
| product-analytics | 0.6.7 | 5 source entries | — | [Guide](priority-review.md) · [productAnalytics](../src/trackingOptions.ts#L67) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Catalog definitions, event versions and payload fields |
| quickbooks | 0.2.1 | 2 source entries | `createQuickBooksClient.catalog`, `createQuickBooksClient.createBill`, `createQuickBooksClient.getBill`, `createQuickBooksClient.getBillState`, `createQuickBooksClient.reference` | [Guide](integration-depth.md) · [quickbooks](../src/businessClients.ts#L44) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | Company, catalog, references, bill payload and retry IDs |
| rapier3d | 0.22.1 | 1 source entry | — | [Guide](integration-audit.md) · [rapier](../src/integrationInputs.ts#L253) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | WebAssembly memory reservation |
| rendering | 0.15.1 | 1 source entry | — | [Guide](integration-audit.md) · [rendering](../src/integrationInputs.ts#L261) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Invalidation timing, scheduler and lifecycle callbacks |
| renown | 0.3.13 | CLI | — | [Guide](integration-audit.md) · [renown](../src/renown.ts#L6) · [Tests](../tests/renown.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Packaged Renown CLI target and file presence |
| reports | 0.1.3 | 1 source entry | — | [Guide](integration-audit.md) · [reports](../src/integrationInputs.ts#L271) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | CSV headers, rows and column alignment |
| scoped-state | 0.3.2 | 1 source entry | — | [Guide](integration-audit.md) · [scopedState](../src/integrationOptions.ts#L338) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Scoped initial values, preservation and direct functions |
| search | 0.7.0 | 9 source entries | — | [Guide](priority-review.md) · [search](../src/searchOptions.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Reader, map, renderer, redirects, robots, cache and Brave options |
| support | 0.2.0-beta.7 | 4 source entries | — | [Guide](priority-review.md) · [support](../src/packageChecks.ts#L98) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Desk database and health setup, requester projections |
| svg-parts | 0.1.0-beta.4 | 1 source entry | — | [Guide](integration-audit.md) · [svgParts](../src/integrationInputs.ts#L290) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | SVG input and root markup |
| theme | 0.1.2 | 2 source entries | `createThemeStore.setPreference`, `createThemeStore.subscribe` | [Guide](integration-audit.md) · [theme](../src/integrationInputs.ts#L296) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Theme preferences, browser target, subscription and setter |
| tour | 0.3.0-beta.11 | 8 source entries | `useTourActions.register`, `useTourActions.registerAll`, `useTourActions.resolve`, `useTourConditions.register`, `useTourConditions.registerAll`, `useTourConditions.resolve` | [Guide](priority-review.md) · [tour](../src/packageChecks.ts#L106) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Controller, registry namespaces, handlers, conditions and demo data |
| vue-composables | 0.4.2 | 1 source entry | — | [Guide](integration-audit.md) · [vue](../src/integrationInputs.ts#L321) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Offset pagination totals, initial page and page size |
| vulnerabilities | 0.17.10 | 7 source entries | — | [Guide](priority-review.md) · [vulnerabilities](../src/vulnerabilityOptions.ts#L4) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Feed stores and history, freshness, report policy and evidence inputs |
| vulnerabilities-epss | 0.1.11 | 2 source entries | — | [Guide](integration-audit.md) · [epss](../src/integrationOptions.ts#L345) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | CVE batches, dates, URL and request limits |
| vulnerabilities-kev | 0.1.11 | 2 source entries | — | [Guide](integration-audit.md) · [kev](../src/integrationOptions.ts#L372) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | KEV endpoint, catalog metadata, count and CVE IDs |
| vulnerabilities-osv | 0.1.14 | 2 source entries | — | [Guide](integration-audit.md) · [osv](../src/integrationOptions.ts#L398) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Query identity, retry policy and advisory timestamps |
| vulnerabilities-report | 0.1.7 | 1 source entry | — | [Guide](integration-audit.md) · [vulnerabilityReport](../src/integrationInputs.ts#L336) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-runtime.mjs) | Report scope, source, timestamps, issue IDs and determinations |
| vulnerabilities-ubuntu | 0.1.10 | 1 source entry | — | [Guide](integration-depth.md) · [ubuntu](../src/vulnerabilityOptions.ts#L52) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/integration-contracts.mjs) | Ubuntu component validation and advisory normalization |
| vulnerabilities-witness | 0.7.20 | 7 source entries | `createEvidenceWitnessService.maintain` | [Guide](priority-review.md) · [witness](../src/vulnerabilityOptions.ts#L74) · [Tests](../tests/integrations.test.ts) · [Fixture](../tests/priority-consumer.mjs) | Service, schema handle, key timestamps, rotation and maintenance |
