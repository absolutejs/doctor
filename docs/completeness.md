# Diagnostic completeness

Start with the 21 packages that used only shared rules in Doctor 0.132, then the other 40 integrations, then the remaining census. The [review tracker](reviews.md) records existing evidence. This queue tracks depth separately.

- [In progress](#in-progress) — 15
- [Integration queue](#integration-queue) — 40
- [Remaining census](#remaining-census) — 204
- [Signed off](#signed-off) — 6

## Completion criteria

For each pin, inventory public entry points and options, trace package-specific checks, document intentional exclusions, exercise dependency compatibility and production behavior, and test valid, broken, dynamic and boundary inputs. Include fixes and runtime limits in the guide. Record the handler, test, scope, compatibility and limits in [completeness.json](completeness.json). Keep a concrete next task until those steps are done. Changed pins reopen the audit.

The [integration inventory](integration-exports.json) lists callable exports and constructors from pinned type declarations. Queue examples show exports without a registered integration check. Some are pure helpers. Inspect returned methods, wildcard paths and unresolved types manually. Source counts come from the [probe](coverage.md) and do not measure completeness.

## In progress

| Package | Pin | Existing evidence | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- |
| arazzo | 0.1.7 | 2 source entries | [Guide](integration-depth.md) · [arazzo](../src/serviceOptions.ts#L110) · [Tests](../tests/integrations.test.ts) | Review workflow execution, discovery and OAuth scope references |
| attach | 0.1.0-beta.2 | 3 source entries | [Guide](integration-depth.md) · [attach](../src/serviceOptions.ts#L57) · [Tests](../tests/integrations.test.ts) | Check remote download and script origin policies |
| audience-audiense | 0.0.4 | 1 source entry | [Guide](integration-depth.md) · [audiense](../src/serviceOptions.ts#L19) · [Tests](../tests/integrations.test.ts) | Trace audience source registration and baseline ID overrides |
| audit-elysia | 0.3.4 | 1 source entry | [Guide](integration-depth.md) · [auditElysia](../src/serviceOptions.ts#L26) · [Tests](../tests/integrations.test.ts) | Exercise plugin ordering with Elysia and trace correlation with telemetry |
| calendar | 0.5.0 | 4 source entries | [Guide](integration-depth.md) · [calendar](../src/serviceOptions.ts#L98) · [Tests](../tests/integrations.test.ts) | Trace watch renewal channels and page versus sync tokens |
| commerce-operations | 0.1.0 | 4 source entries | [Guide](integration-depth.md) · [commerceOperations](../src/serviceOptions.ts#L4) · [Tests](../tests/integrations.test.ts) | Audit tender and reservation rules and adapter registration |
| commerce-wishes | 0.2.0-beta.2 | 1 source entry | [Guide](integration-depth.md) · [commerceWishes](../src/serviceOptions.ts#L8) · [Tests](../tests/integrations.test.ts) | Review webhook signature wiring and payment reconciliation |
| insights | 0.1.0-beta.8 | 3 source entries | [Guide](integration-depth.md) · [insights](../src/trackingOptions.ts#L4) · [Tests](../tests/integrations.test.ts) | Exercise Drizzle database compatibility and tracking consent changes |
| performance | 0.1.1-beta.6 | 3 source entries | [Guide](integration-depth.md) · [performance](../src/trackingOptions.ts#L15) · [Tests](../tests/integrations.test.ts) | Check route shape normalization and rollup callback lists |
| product-analytics | 0.6.7 | 4 source entries | [Guide](integration-depth.md) · [productAnalytics](../src/trackingOptions.ts#L56) · [Tests](../tests/integrations.test.ts) | Compare validateTrackingEvent calls with event catalog versions |
| search | 0.7.0 | 7 source entries | [Guide](integration-depth.md) · [search](../src/searchOptions.ts#L4) · [Tests](../tests/integrations.test.ts) | Trace overrides from readWebpage and mapWebsite through robots and redirect policy |
| support | 0.2.0-beta.7 | 2 source entries | [Guide](integration-depth.md) · [support](../src/packageChecks.ts#L91) · [Tests](../tests/integrations.test.ts) | Trace requester views and Drizzle schema compatibility |
| tour | 0.3.0-beta.11 | 5 source entries | [Guide](integration-depth.md) · [tour](../src/packageChecks.ts#L99) · [Tests](../tests/integrations.test.ts) | Audit condition registries, controller and action bindings |
| vulnerabilities | 0.17.10 | 2 source entries | [Guide](integration-depth.md) · [vulnerabilities](../src/vulnerabilityOptions.ts#L4) · [Tests](../tests/integrations.test.ts) | Audit snapshot stores, scan policy and evidence publishing |
| vulnerabilities-witness | 0.7.20 | 4 source entries | [Guide](integration-depth.md) · [witness](../src/vulnerabilityOptions.ts#L74) · [Tests](../tests/integrations.test.ts) | Trace schema initialization and signing key rotation |

## Integration queue

| Package | Pin | Existing evidence | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- |
| absolute | 0.20.0-beta.594 | Metadata | — | resolve ./asset-module-shim, resolve ./style-module-shim, LoaderError, activeSecurityHeadersFor, appendStreamingSlotPatchesToStream, and 725 more |
| admin | 0.3.2 | Metadata | — | SiteAdminAuthorizationError, authorizeSiteAdmin, capabilitiesForRole, and 3 more |
| analytics | 0.1.3 | 1 source entry | — | aggregateAnalytics, compareCohorts, normalizeRouteTemplate, and 1 more |
| attribution | 0.3.5 | 2 source entries | — | createAttributionStore, decorateAttributionUrl, hasGoogleClickIdentifiers, and 5 more |
| audience | 0.0.6 | 2 source entries | — | affinityItemsOverlap, affinityOverlap, cosineSimilarity |
| blog | 0.2.2 | 2 source entries | — | resolve ./package.json, countWords, defineAuthor, definePost, and 13 more |
| chat | 0.1.2 | 1 source entry | — | Audit options and compatibility |
| chat-matrix | 0.1.2 | 1 source entry | — | Audit options and compatibility |
| collectibles | 0.1.4 | Metadata | — | chooseWeightedEdition, createSeededRng, drawWeightedTrait, and 9 more |
| commerce-barcodes-bwip | 0.1.0 | Metadata | — | renderBarcodeSvg |
| commerce-operations-promostandards | 0.3.0 | 1 source entry | — | buildInventoryLevelsEnvelope, buildMediaContentEnvelope, classTypeToView, and 5 more |
| commerce-programs | 0.2.0-beta.1 | Metadata | — | allocateFixedKitPrice, authorizeStoreCredit, employeeStoreCreditBalance, and 7 more |
| commerce-stores | 0.4.0-beta.5 | Metadata | — | applyReleaseCatalogOrder, calculateStoreEarningsCents, defaultStoreHostname, and 33 more |
| dbml | 0.5.2 | Metadata | — | columnText, detailLine, detailWhen, and 22 more |
| devices | 0.7.4 | 1 source entry | — | DeviceError, availableCapability, installDeviceAdapter, and 16 more |
| e2ee | 0.8.2 | 1 source entry | — | E2EEConfigurationError, E2EEProviderSelectionError, checkE2EECertification, and 16 more |
| e2ee-mls | 0.6.0 | 1 source entry | — | Audit options and compatibility |
| e2ee-webcrypto | 0.3.0 | 1 source entry | — | generateWebCryptoRecipientKeyPair |
| enrich | 0.1.9 | 1 source entry | — | DnsLookupError, applyTemplate, asTemplate, and 34 more |
| esign-docusign | 0.0.6 | 2 source entries | — | Audit options and compatibility |
| esign-dropbox-sign | 0.0.6 | 2 source entries | — | Audit options and compatibility |
| handoff | 0.2.1 | 1 source entry | — | handoffCorrelationFrom, memoryHandoffStore, sanitizeHandoffText, and 5 more |
| hotkeys | 0.1.2 | 1 source entry | — | resolve ./package.json, chordFromEvent, chordMatches, createHotkeyRegistry, and 9 more |
| key-transparency | 0.2.2 | 1 source entry | — | KeyTransparencyError, KeyTransparencyProviderSelectionError, checkKeyTransparencyCertification, and 14 more |
| key-transparency-memory | 0.2.1 | 1 source entry | — | Audit options and compatibility |
| machines-bridge | 0.2.0-beta.3 | 2 source entries | — | buildInfo, buildLegacyInfo, bunSpawner, and 21 more |
| marketplace | 0.1.12 | Metadata | — | applyAntiSnipe, assertIdempotencyKey, assertMarketAmount, and 10 more |
| partnership | 0.32.1 | 1 source entry | — | TrustFitCheckpointError, TrustFitCheckpointWriteError, TrustFitReviewError, and 76 more |
| rapier3d | 0.22.1 | Metadata | — | Ball, BroadPhase, CCDSolver, and 89 more |
| rendering | 0.15.1 | Metadata | — | alphaCoverage, associateAlphaColor, bindAlphaToCoverageDestination, and 31 more |
| renown | 0.3.13 | Metadata | — | resolve ./package.json |
| reports | 0.1.3 | Metadata | — | chartValues, csvCell, downloadText, and 4 more |
| scoped-state | 0.3.2 | 1 source entry | — | Audit options and compatibility |
| svg-parts | 0.1.0-beta.4 | Metadata | — | applyParts, availablePaints, colorMapOf, and 23 more |
| theme | 0.1.2 | Metadata | — | createThemeStore, parseTheme, resolveTheme, and 4 more |
| vue-composables | 0.4.2 | Metadata | — | resolve ./*, configureAsyncNotifier, isTextSubmitKey, runAsyncAction, and 7 more |
| vulnerabilities-epss | 0.1.11 | 1 source entry | — | batchEpssCves, normalizeEpssResponse |
| vulnerabilities-kev | 0.1.11 | 1 source entry | — | normalizeKevCatalog |
| vulnerabilities-osv | 0.1.14 | 1 source entry | — | normalizeOsvAdvisory |
| vulnerabilities-report | 0.1.7 | Metadata | — | createReportedIssueFromFinding, createVulnerabilitySecurityReport, renderVulnerabilitySecurityReportHtml |

## Remaining census

| Package | Pin | Existing evidence | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- |
| a2a | 0.6.0 | 7 source entries | — | Inventory configuration, dependencies and host checks |
| agency | 0.9.2 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| agent | 0.53.0 | 100 source entries | — | Inventory configuration, dependencies and host checks |
| agent-conformance | 0.17.0 | 25 source entries | — | Inventory configuration, dependencies and host checks |
| agent-control | 0.8.1 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-discovery | 0.3.0 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange | 0.8.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-a2a | 0.4.3 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-broker | 0.5.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-browser | 0.3.6 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-destinations | 0.4.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-discovery | 0.1.6 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-email | 0.7.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-google | 0.2.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-http-destination | 0.3.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-local | 0.3.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-mandate-stores | 0.3.1 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-mandate-webcrypto | 0.3.3 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-microsoft | 0.2.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth | 0.4.4 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth-stores | 0.2.3 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-oauth-webcrypto | 0.2.6 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-exchange-permissions | 0.3.3 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-postgres | 0.4.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-provider-conformance | 0.4.4 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-secure-messaging | 0.4.3 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-secure-messaging-stores | 0.3.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-exchange-webauthn | 0.7.3 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| agent-inbox | 0.5.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-memory | 0.3.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| agent-reputation | 0.5.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| agent-runtime | 0.4.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| agent-sandbox | 0.4.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| agent-trust | 0.3.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| agents-mcp | 0.3.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| ai | 0.15.3 | 25 source entries | — | Inventory configuration, dependencies and host checks |
| ai-gateway | 0.7.0 | 7 source entries | — | Inventory configuration, dependencies and host checks |
| angular-check | 0.1.3 | Metadata | — | Inventory configuration, dependencies and host checks |
| artifacts | 0.9.0 | 11 source entries | — | Inventory configuration, dependencies and host checks |
| attest | 0.3.1 | Provider | — | Inventory configuration, dependencies and host checks |
| audit | 0.3.1 | Provider | — | Inventory configuration, dependencies and host checks |
| audit-postgres | 0.4.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| audit-s3 | 0.2.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| auth | 0.119.0 | 16 source entries | — | Inventory configuration, dependencies and host checks |
| auth-expo | 0.0.10 | Metadata | — | Inventory configuration, dependencies and host checks |
| auth-twilio | 0.4.2 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| autoscaler | 0.4.0 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| beacon | 0.7.0-beta.60 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| billing | 0.27.0 | 20 source entries | — | Inventory configuration, dependencies and host checks |
| blob | 0.10.2 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| bvm | 0.1.7 | Metadata | — | Inventory configuration, dependencies and host checks |
| changelog | 0.10.6 | Provider | — | Inventory configuration, dependencies and host checks |
| chat-slack | 0.2.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| cli | 0.3.0-beta.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce | 0.40.1-beta.85 | 39 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-barcode-adapter-browser | 0.1.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce-barcode-adapter-zpl | 0.1.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce-barcodes | 0.1.1 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-customcat | 0.6.20-beta.9 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-dubow | 0.2.0-beta.3 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-easypost | 0.19.19-beta.6 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce-machines | 0.3.0-beta.5 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce-nmi | 0.1.0-beta.3 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-operations-procurement | 0.2.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-resend | 0.19.19-beta.6 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| commerce-square | 0.1.0-beta.5 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| commerce-stripe | 0.25.1-beta.26 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| compliance | 0.14.0 | Provider | — | Inventory configuration, dependencies and host checks |
| compute | 0.13.1 | Provider | — | Inventory configuration, dependencies and host checks |
| consent | 0.3.1 | Provider | — | Inventory configuration, dependencies and host checks |
| crm | 0.0.10-alpha.14 | 9 source entries | — | Inventory configuration, dependencies and host checks |
| dataset-github | 0.0.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| dataset-gleif | 0.0.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| dataset-sec-edgar | 0.0.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| demo | 0.0.1-beta.3 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| deploy | 0.40.1 | 8 source entries | — | Inventory configuration, dependencies and host checks |
| devices-capacitor | 0.8.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| devices-expo | 0.0.15 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| diagnostics | 0.6.3 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| discover | 0.3.4 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch | 0.14.1 | 26 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-apns | 0.5.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| dispatch-aws-end-user-messaging | 0.5.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-fcm | 0.5.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-infobip | 0.5.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-postmark | 0.3.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| dispatch-push-postgres | 0.7.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-resend | 0.10.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-sinch | 0.7.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-smsboosting | 0.5.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-telnyx | 0.7.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-twilio | 0.10.0 | 9 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-vonage | 0.6.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| dispatch-whatsapp-cloud | 0.3.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| doctor | 0.133.0 | Metadata | — | Inventory configuration, dependencies and host checks |
| documents | 0.3.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| eden | 0.3.3 | Metadata | — | Inventory configuration, dependencies and host checks |
| egress | 0.4.2 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| email | 0.15.0 | 16 source entries | — | Inventory configuration, dependencies and host checks |
| engagement | 0.0.14 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| engagement-apollo | 0.0.20 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| engagement-moltsets | 0.0.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| errors | 0.12.6 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| errors-postgres | 0.5.1 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| esign | 0.1.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| execution | 0.18.0 | 13 source entries | — | Inventory configuration, dependencies and host checks |
| git | 0.32.2 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| health | 0.7.0 | Provider | — | Inventory configuration, dependencies and host checks |
| http | 0.1.0 | 8 source entries | — | Inventory configuration, dependencies and host checks |
| incidents | 0.3.0 | Provider | — | Inventory configuration, dependencies and host checks |
| isolated-jsc | 0.16.1 | Provider | — | Inventory configuration, dependencies and host checks |
| linked-providers | 0.1.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| logs | 0.4.0 | Provider | — | Inventory configuration, dependencies and host checks |
| manifest | 0.10.2 | Provider | — | Inventory configuration, dependencies and host checks |
| mcp | 0.38.0 | 15 source entries | — | Inventory configuration, dependencies and host checks |
| media | 0.0.1-beta.30 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| meeting | 0.0.1-beta.18 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| meeting-discord | 0.0.1-beta.19 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| meeting-recall | 0.0.1-beta.17 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| metering | 0.10.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| metrics | 0.8.1 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| observability | 0.10.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| onchain | 0.1.4 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| onchain-base | 0.0.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| outcomes | 0.4.1 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| policy | 0.6.0 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| pwa | 0.21.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| queue | 0.16.2 | Provider | — | Inventory configuration, dependencies and host checks |
| queue-postgres | 0.3.4 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| queue-redis | 0.2.2 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| rag | 0.40.1 | 36 source entries | — | Inventory configuration, dependencies and host checks |
| rag-pinecone | 0.1.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| rag-postgres | 0.1.1 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| rag-sqlite | 0.0.15 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| rate-limit | 0.10.3 | 12 source entries | — | Inventory configuration, dependencies and host checks |
| recovery | 0.5.0 | Report | — | Inventory configuration, dependencies and host checks |
| reliability | 0.2.4 | Provider | — | Inventory configuration, dependencies and host checks |
| replay | 0.6.1 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| router | 0.12.2 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| rules | 0.1.2 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| runtime | 0.9.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| secrets | 0.13.0 | 12 source entries | — | Inventory configuration, dependencies and host checks |
| secure-messaging | 0.11.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation | 0.2.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-delivery | 0.2.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-https | 0.1.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-mimi | 0.0.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| secure-messaging-federation-webcrypto | 0.0.4 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| secure-messaging-postgres | 0.5.2 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| secure-messaging-redis | 0.6.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| secure-messaging-store-conformance | 0.3.3 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| secure-transfer | 0.5.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| secure-transfer-local | 0.4.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| secure-transfer-s3 | 0.4.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| secure-transfer-webcrypto | 0.1.5 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| slo | 0.2.0 | Provider | — | Inventory configuration, dependencies and host checks |
| stock-images | 0.3.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| stock-images-pexels | 0.2.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| stock-images-unsplash | 0.2.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync | 4.11.0 | 46 source entries | — | Inventory configuration, dependencies and host checks |
| sync-automerge | 0.0.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync-bus-pg | 0.4.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| sync-bus-redis | 0.3.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| sync-capacitor | 0.10.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| sync-expo | 0.1.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| sync-loro | 0.0.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync-pack-chat | 0.3.0 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-comments | 0.9.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-counters | 0.3.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync-pack-digest | 0.5.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-favorites | 0.6.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-mentions | 0.5.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-notifications | 0.7.2 | 6 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-presence | 0.8.0 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-triage | 0.7.0 | 4 source entries | — | Inventory configuration, dependencies and host checks |
| sync-pack-utils | 0.1.8 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync-pubsub | 0.1.2 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| sync-yjs | 0.1.3 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| telemetry | 0.5.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice | 0.16.0 | 211 source entries | — | Inventory configuration, dependencies and host checks |
| voice-assemblyai | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-azure | 0.2.7 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| voice-cartesia | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-deepgram | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-elevenlabs | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-gemini | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-gladia | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-google-speech | 0.2.7 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| voice-lmnt | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-neets | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-openai | 0.3.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-openai-whisper | 0.3.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-playht | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-rime | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-smallest | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-soniox | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-speechmatics | 0.2.7 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| voice-tester | 0.0.4-beta.8 | 3 source entries | — | Inventory configuration, dependencies and host checks |
| vue-check | 0.4.1 | Metadata | — | Inventory configuration, dependencies and host checks |
| vulnerabilities-postgres | 0.10.0 | 2 source entries | — | Inventory configuration, dependencies and host checks |
| vulnerabilities-worker | 0.3.0 | 1 source entry | — | Inventory configuration, dependencies and host checks |
| wallet | 0.14.0 | 9 source entries | — | Inventory configuration, dependencies and host checks |
| wallet-stripe | 0.7.1 | 5 source entries | — | Inventory configuration, dependencies and host checks |
| webmcp | 0.5.0 | 6 source entries | — | Inventory configuration, dependencies and host checks |

## Signed off

| Package | Pin | Existing evidence | Audit links | Next task or signed scope |
| --- | --- | --- | --- | --- |
| browser-session | 0.2.5 | 6 source entries | [Guide](integration-depth.md) · [browserSession](../src/browserSession.ts#L4) · [Tests](../tests/integrations.test.ts) | Pool, launcher, health, human input and access methods |
| hcss | 0.1.1 | 1 source entry | [Guide](integration-depth.md) · [hcss](../src/businessClients.ts#L4) · [Tests](../tests/integrations.test.ts) | HeavyJob client, request limits and four UUID methods |
| job-sources | 0.2.2 | 3 source entries | [Guide](integration-depth.md) · [jobSources](../src/businessClients.ts#L11) · [Tests](../tests/integrations.test.ts) | Board identity, regions, list and bounded transport |
| procore | 0.2.1 | 2 source entries | [Guide](integration-depth.md) · [procore](../src/businessClients.ts#L89) · [Tests](../tests/integrations.test.ts) | Client, uploads, delivery logs and scoped project calls |
| quickbooks | 0.2.1 | 2 source entries | [Guide](integration-depth.md) · [quickbooks](../src/businessClients.ts#L44) · [Tests](../tests/integrations.test.ts) | Company, catalog, references, bill payload and retry IDs |
| vulnerabilities-ubuntu | 0.1.10 | 1 source entry | [Guide](integration-depth.md) · [ubuntu](../src/vulnerabilityOptions.ts#L52) · [Tests](../tests/integrations.test.ts) | Ubuntu component validation and advisory normalization |
