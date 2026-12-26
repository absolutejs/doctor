# Doctor package reviews

Generated from [review decisions](reviews.json) and the [coverage matrix](coverage.md). All 265 packages use the @absolutejs scope.

- [Partial](#partial) — 0
- [Pending](#pending) — 0
- [Reviewed](#reviewed) — 241
- [Intentionally generic](#intentionally-generic) — 24

## Resume here

All census packages have a decision.

Use the [review procedure](diagnostics.md#review-queue) to close a row. A version change reopens the decision. The version is the census pin, which may differ from the release used by a guide or test.

- **Partial** means a source probe, provider export or prior decision exists. Confirm the package-specific checks and record missing evidence.
- **Pending** means no decision or source/provider signal was recorded. Check for diagnostics outside the probe before adding one.
- **Reviewed** means a guide and regression test cover a specific check. This records scope, not a fresh test run or complete API coverage.
- **Intentionally generic** records why metadata checks suffice.

Report checks use supplied runtime evidence outside the source probe. Source counts refer to detected calls, values and slots. Provider versions describe exported contracts. See the matrix for exact names and metadata requirements.

## Partial

| Package | Pin | Check path | Evidence or decision |
| --- | --- | --- | --- |

## Pending

| Package | Pin | Check path | Evidence or decision |
| --- | --- | --- | --- |

## Reviewed

| Package | Pin | Check path | Evidence or decision |
| --- | --- | --- | --- |
| a2a | 0.6.0 | Source (7) | [Guide](protocol-review.md) · [Test](../tests/protocol-consumer.mjs) |
| agency | 0.9.2 | Source (4) | [Guide](control-review.md) · [Test](../tests/control-consumer.mjs) |
| agent | 0.53.0 | Source (100) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-conformance | 0.17.0 | Source (25) | [Guide](control-review.md) · [Test](../tests/control-consumer.mjs) |
| agent-control | 0.8.1 | Source (3) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-discovery | 0.3.0 | Source (5) | [Guide](control-review.md) · [Test](../tests/control-consumer.mjs) |
| agent-exchange | 0.8.0 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-a2a | 0.4.3 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-broker | 0.5.1 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-browser | 0.3.6 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-destinations | 0.4.3 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-discovery | 0.1.6 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-email | 0.7.4 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-google | 0.2.3 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-http-destination | 0.3.4 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-local | 0.3.1 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-mandate-stores | 0.3.1 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-mandate-webcrypto | 0.3.3 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-microsoft | 0.2.3 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-oauth | 0.4.4 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-oauth-stores | 0.2.3 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-oauth-webcrypto | 0.2.6 | Source (1) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-permissions | 0.3.3 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-postgres | 0.4.0 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-provider-conformance | 0.4.4 | Source (6) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-secure-messaging | 0.4.3 | Source (2) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-secure-messaging-stores | 0.3.0 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-exchange-webauthn | 0.7.3 | Source (3) | [Guide](exchange-review.md) · [Test](../tests/exchange-consumer.mjs) |
| agent-inbox | 0.5.0 | Source (1) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-memory | 0.3.0 | Source (1) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-reputation | 0.5.0 | Source (6) | [Guide](persistence-review.md) · [Test](../tests/persistence-consumer.mjs) |
| agent-runtime | 0.4.0 | Source (2) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-sandbox | 0.4.0 | Source (6) | [Guide](agent-review.md) · [Test](../tests/agent-consumer.mjs) |
| agent-trust | 0.3.0 | Source (6) | [Guide](control-review.md) · [Test](../tests/control-consumer.mjs) |
| agents-mcp | 0.3.0 | Source (2) | [Guide](protocol-review.md) · [Test](../tests/protocol-consumer.mjs) |
| ai | 0.15.3 | Source (25) | [Guide](ai-review.md) · [Test](../tests/ai-consumer.mjs) |
| ai-gateway | 0.7.0 | Source (7) | [Guide](payments-review.md) · [Test](../tests/gateway-consumer.mjs) |
| analytics | 0.1.3 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| arazzo | 0.1.7 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| artifacts | 0.9.0 | Source (11) | [Guide](adapter-review.md) · [Test](../tests/artifacts-consumer.mjs) |
| attach | 0.1.0-beta.2 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| attest | 0.3.1 | Provider v1 | [Guide](attest-review.md) · [Test](../tests/attest-consumer.mjs) |
| attribution | 0.3.5 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| audience | 0.0.6 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| audience-audiense | 0.0.4 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| audit | 0.3.1 | Provider v1 | [Guide](audit-review.md) · [Test](../tests/audit-consumer.mjs) |
| audit-elysia | 0.3.4 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| audit-postgres | 0.4.0 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| audit-s3 | 0.2.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| auth | 0.119.0 | Source (16) | [Guide](auth-review.md) · [Test](../tests/auth-consumer.mjs) |
| auth-twilio | 0.4.2 | Source (1) | [Guide](auth-review.md) · [Test](../tests/auth-consumer.mjs) |
| autoscaler | 0.4.0 | Source (5) | [Guide](autoscaler-review.md) · [Test](../tests/autoscaler-consumer.mjs) |
| beacon | 0.7.0-beta.60 | Source (2) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| billing | 0.27.0 | Source (20) | [Guide](invoice-review.md) · [Test](../tests/invoices-consumer.mjs) |
| blob | 0.10.2 | Source (5) | [Guide](blob-review.md) · [Test](../tests/blob-consumer.mjs) |
| blog | 0.2.2 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| browser-session | 0.2.5 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| calendar | 0.5.0 | Source (3) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| changelog | 0.10.6 | Provider v1 | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) |
| chat | 0.1.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| chat-matrix | 0.1.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| chat-slack | 0.2.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| cli | 0.3.0-beta.4 | Source (1) | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) |
| commerce | 0.40.1-beta.85 | Source (39) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-barcode-adapter-browser | 0.1.1 | Source (1) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-barcode-adapter-zpl | 0.1.1 | Source (1) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-barcodes | 0.1.1 | Source (2) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-customcat | 0.6.20-beta.9 | Source (3) | [Guide](fulfillment-review.md) · [Test](../tests/fulfillment-consumer.mjs) |
| commerce-dubow | 0.2.0-beta.3 | Source (4) | [Guide](fulfillment-review.md) · [Test](../tests/fulfillment-consumer.mjs) |
| commerce-easypost | 0.19.19-beta.6 | Source (1) | [Guide](fulfillment-review.md) · [Test](../tests/fulfillment-consumer.mjs) |
| commerce-machines | 0.3.0-beta.5 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| commerce-nmi | 0.1.0-beta.3 | Source (2) | [Guide](payments-review.md) · [Test](../tests/reconciliation-consumer.mjs) |
| commerce-operations | 0.1.0 | Source (4) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| commerce-operations-procurement | 0.2.0 | Source (2) | [Guide](fulfillment-review.md) · [Test](../tests/fulfillment-consumer.mjs) |
| commerce-operations-promostandards | 0.3.0 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| commerce-resend | 0.19.19-beta.6 | Source (1) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-square | 0.1.0-beta.5 | Source (3) | [Guide](payments-review.md) · [Test](../tests/checkout-consumer.mjs) |
| commerce-stripe | 0.25.1-beta.26 | Source (3) | [Guide](commerce-review.md) · [Test](../tests/commerce-consumer.mjs) |
| commerce-wishes | 0.2.0-beta.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| compliance | 0.14.0 | Provider v1 | [Guide](compliance-review.md) · [Test](../tests/compliance-consumer.mjs) |
| compute | 0.13.1 | Provider v1 | [Guide](worker-review.md) · [Test](../tests/worker-consumer.mjs) |
| consent | 0.3.1 | Provider v1 | [Guide](consent-review.md) · [Test](../tests/consent-consumer.mjs) |
| crm | 0.0.10-alpha.14 | Source (9) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| dataset-github | 0.0.3 | Source (1) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| dataset-gleif | 0.0.4 | Source (1) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| dataset-sec-edgar | 0.0.4 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| demo | 0.0.1-beta.3 | Source (3) | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) |
| deploy | 0.40.1 | Source (8) | [Guide](deploy-review.md) · [Test](../tests/deploy-consumer.mjs) |
| devices | 0.7.4 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| devices-capacitor | 0.8.4 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| devices-expo | 0.0.15 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| diagnostics | 0.6.3 | Source (3) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| discover | 0.3.4 | Source (2) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| dispatch | 0.14.1 | Source (26) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-apns | 0.5.0 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-aws-end-user-messaging | 0.5.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-fcm | 0.5.0 | Source (2) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-infobip | 0.5.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-postmark | 0.3.0 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-push-postgres | 0.7.0 | Source (2) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-resend | 0.10.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-sinch | 0.7.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-smsboosting | 0.5.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-telnyx | 0.7.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-twilio | 0.10.0 | Source (9) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-vonage | 0.6.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| dispatch-whatsapp-cloud | 0.3.0 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| documents | 0.3.0 | Source (4) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| e2ee | 0.8.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| e2ee-mls | 0.6.0 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| e2ee-webcrypto | 0.3.0 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| egress | 0.4.2 | Source (4) | [Guide](egress-review.md) · [Test](../tests/egress-consumer.mjs) |
| email | 0.15.0 | Source (16) | [Guide](email-review.md) · [Test](../tests/email.test.ts) |
| engagement | 0.0.14 | Source (2) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| engagement-apollo | 0.0.20 | Source (1) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| engagement-moltsets | 0.0.3 | Source (1) | [Guide](discovery-review.md) · [Test](../tests/replica-consumer.mjs) |
| errors | 0.12.6 | Source (3) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| errors-postgres | 0.5.1 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| esign | 0.1.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| esign-docusign | 0.0.6 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| esign-dropbox-sign | 0.0.6 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| execution | 0.18.0 | Source (13) | [Guide](control-review.md) · [Test](../tests/control-consumer.mjs) |
| git | 0.32.2 | Source (5) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| handoff | 0.2.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| hcss | 0.1.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| health | 0.7.0 | Provider v1 | [Guide](health-review.md) · [Test](../tests/health-consumer.mjs) |
| http | 0.1.0 | Source (8) | [Guide](network-review.md) · [Test](../tests/network-consumer.mjs) |
| incidents | 0.3.0 | Provider v1 | [Guide](incidents-review.md) · [Test](../tests/incidents-consumer.mjs) |
| insights | 0.1.0-beta.8 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| isolated-jsc | 0.16.1 | Provider v1 | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| job-sources | 0.2.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| key-transparency | 0.2.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| key-transparency-memory | 0.2.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| linked-providers | 0.1.0 | Source (1) | [Guide](linked-accounts.md) · [Test](../tests/linked.test.ts) |
| logs | 0.4.0 | Provider v1 | [Guide](logs-review.md) · [Test](../tests/logs-consumer.mjs) |
| machines-bridge | 0.2.0-beta.3 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| manifest | 0.10.2 | Provider v1 | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) |
| mcp | 0.38.0 | Source (15) | [Guide](protocol-review.md) · [Test](../tests/protocol-consumer.mjs) |
| media | 0.0.1-beta.30 | Source (1) | [Guide](voice-review.md) · [Test](../tests/recording-consumer.mjs) |
| meeting | 0.0.1-beta.18 | Source (3) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| meeting-discord | 0.0.1-beta.19 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| meeting-recall | 0.0.1-beta.17 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| metering | 0.10.0 | Source (6) | [Guide](metering-review.md) · [Test](../tests/metering-consumer.mjs) |
| metrics | 0.8.1 | Source (3) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| observability | 0.10.0 | Source (3) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| onchain | 0.1.4 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| onchain-base | 0.0.4 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| outcomes | 0.4.1 | Source (2) | [Guide](persistence-review.md) · [Test](../tests/persistence-consumer.mjs) |
| partnership | 0.32.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| performance | 0.1.1-beta.6 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| policy | 0.6.0 | Source (5) | [Guide](persistence-review.md) · [Test](../tests/persistence-consumer.mjs) |
| procore | 0.2.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| product-analytics | 0.6.7 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| pwa | 0.21.0 | Source (6) | [Guide](dispatch-review.md) · [Test](../tests/dispatch-consumer.mjs) |
| queue | 0.16.2 | Provider v1 | [Guide](worker-review.md) · [Test](../tests/worker-consumer.mjs) |
| queue-postgres | 0.3.4 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| queue-redis | 0.2.2 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| quickbooks | 0.2.1 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| rag | 0.40.1 | Source (36) | [Guide](email-review.md) · [Test](../tests/checkpoints.test.ts) |
| rag-pinecone | 0.1.1 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| rag-postgres | 0.1.1 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| rag-sqlite | 0.0.15 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| rate-limit | 0.10.3 | Source (12) | [Guide](network-review.md) · [Test](../tests/network-consumer.mjs) |
| recovery | 0.5.0 | Report | [Guide](recovery-review.md) · [Test](../tests/recovery-consumer.mjs) |
| reliability | 0.2.4 | Provider v1 | [Guide](reliability-review.md) · [Test](../tests/reliability-consumer.mjs) |
| replay | 0.6.1 | Source (2) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| router | 0.12.2 | Source (2) | [Guide](capacity-review.md) · [Test](../tests/capacity-consumer.mjs) |
| rules | 0.1.2 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| runtime | 0.9.0 | Source (4) | [Guide](capacity-review.md) · [Test](../tests/capacity-consumer.mjs) |
| scoped-state | 0.3.2 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| search | 0.7.0 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| secrets | 0.13.0 | Source (12) | [Guide](secrets-review.md) · [Test](../tests/secrets-consumer.mjs) |
| secure-messaging | 0.11.0 | Source (4) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-federation | 0.2.0 | Source (3) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-federation-delivery | 0.2.3 | Source (1) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-federation-https | 0.1.0 | Source (3) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-federation-mimi | 0.0.3 | Source (1) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-federation-webcrypto | 0.0.4 | Source (1) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-postgres | 0.5.2 | Source (6) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-redis | 0.6.3 | Source (1) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-messaging-store-conformance | 0.3.3 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| secure-transfer | 0.5.0 | Source (4) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-transfer-local | 0.4.0 | Source (3) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-transfer-s3 | 0.4.0 | Source (3) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| secure-transfer-webcrypto | 0.1.5 | Source (1) | [Guide](messaging-review.md) · [Test](../tests/exchange.test.ts) |
| slo | 0.2.0 | Provider v1 | [Guide](slo-review.md) · [Test](../tests/slo-consumer.mjs) |
| stock-images | 0.3.0 | Source (3) | [Guide](adapter-review.md) · [Test](../tests/stock-consumer.mjs) |
| stock-images-pexels | 0.2.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/stock-consumer.mjs) |
| stock-images-unsplash | 0.2.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/stock-consumer.mjs) |
| support | 0.2.0-beta.7 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| sync | 4.11.0 | Source (46) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| sync-automerge | 0.0.7 | Source (1) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| sync-bus-pg | 0.4.0 | Source (2) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| sync-bus-redis | 0.3.0 | Source (2) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| sync-capacitor | 0.10.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/session-sync-consumer.mjs) |
| sync-expo | 0.1.0 | Source (4) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| sync-loro | 0.0.7 | Source (1) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| sync-pack-chat | 0.3.0 | Source (5) | [Guide](dispatch-review.md) · [Test](../tests/collaboration-consumer.mjs) |
| sync-pack-comments | 0.9.0 | Source (6) | [Guide](dispatch-review.md) · [Test](../tests/collaboration-consumer.mjs) |
| sync-pack-counters | 0.3.0 | Source (1) | [Guide](dispatch-review.md) · [Test](../tests/reactive-sync-consumer.mjs) |
| sync-pack-digest | 0.5.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/digest-consumer.mjs) |
| sync-pack-favorites | 0.6.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/scoped-sync-consumer.mjs) |
| sync-pack-mentions | 0.5.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/collaboration-consumer.mjs) |
| sync-pack-notifications | 0.7.2 | Source (6) | [Guide](dispatch-review.md) · [Test](../tests/digest-consumer.mjs) |
| sync-pack-presence | 0.8.0 | Source (3) | [Guide](dispatch-review.md) · [Test](../tests/scoped-sync-consumer.mjs) |
| sync-pack-triage | 0.7.0 | Source (4) | [Guide](dispatch-review.md) · [Test](../tests/scoped-sync-consumer.mjs) |
| sync-pack-utils | 0.1.8 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| sync-pubsub | 0.1.2 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| sync-yjs | 0.1.3 | Source (1) | [Guide](sync-review.md) · [Test](../tests/sync-consumer.mjs) |
| telemetry | 0.5.0 | Source (1) | [Guide](observability-review.md) · [Test](../tests/observability-consumer.mjs) |
| tour | 0.3.0-beta.11 | Source (3) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| voice | 0.16.0 | Source (211) | [Guide](voice-review.md) · [Test](../tests/recording-consumer.mjs) |
| voice-assemblyai | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-azure | 0.2.7 | Source (2) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-cartesia | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-deepgram | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-elevenlabs | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-gemini | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-gladia | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-google-speech | 0.2.7 | Source (2) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-lmnt | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-neets | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-openai | 0.3.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-openai-whisper | 0.3.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-playht | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-rime | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-smallest | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-soniox | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-speechmatics | 0.2.7 | Source (1) | [Guide](voice-review.md) · [Test](../tests/voice-consumer.mjs) |
| voice-tester | 0.0.4-beta.8 | Source (3) | [Guide](voice-review.md) · [Test](../tests/tooling-consumer.mjs) |
| vulnerabilities | 0.17.10 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-epss | 0.1.11 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-kev | 0.1.11 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-osv | 0.1.14 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-postgres | 0.10.0 | Source (2) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| vulnerabilities-ubuntu | 0.1.10 | Source (1) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-witness | 0.7.20 | Source (2) | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) |
| vulnerabilities-worker | 0.3.0 | Source (1) | [Guide](adapter-review.md) · [Test](../tests/adapters-consumer.mjs) |
| wallet | 0.14.0 | Source (9) | [Guide](payments-review.md) · [Test](../tests/payments-consumer.mjs) |
| wallet-stripe | 0.7.1 | Source (5) | [Guide](payments-review.md) · [Test](../tests/payments-consumer.mjs) |
| webmcp | 0.5.0 | Source (6) | [Guide](protocol-review.md) · [Test](../tests/protocol-consumer.mjs) |

## Intentionally generic

| Package | Pin | Check path | Evidence or decision |
| --- | --- | --- | --- |
| absolute | 0.20.0-beta.594 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The framework owns build and frontend checks. Use absolute doctor --framework-only --production in the built app. |
| admin | 0.3.2 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The package defines roles and read models. The host must authorize access before querying project records. |
| angular-check | 0.1.3 | Metadata | [Guide](tooling-review.md) · Bun and Angular compiler CLI and TypeScript peer checks cover installation. Run the compiler for template and project errors. |
| auth-expo | 0.0.10 | Metadata | [Guide](auth-review.md) · Check native peers here. Verify secure storage and callback delivery on device. |
| bvm | 0.1.7 | Metadata | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) · The launcher selects Bun outside the app. Check the running version against package engines. |
| collectibles | 0.1.4 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The helpers compute traits, serials and rarity from supplied values. Test deterministic results on the collection data. |
| commerce-barcodes-bwip | 0.1.0 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The renderer consumes individual barcode requests. Check the renderer peer here and use Commerce Barcodes to check printer wiring. |
| commerce-programs | 0.2.0-beta.1 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Kit allocations and credits are per-cart calculations. Validate catalog prices and membership in the storefront. |
| commerce-stores | 0.4.0-beta.5 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Store policy parsers validate records at load time. Test release visibility and permission decisions with the selected store. |
| dbml | 0.5.2 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Schema export is an explicit CLI task. Verify access in that task without loading schema code or contacting a database during diagnosis. |
| doctor | 0.131.0 | Metadata | [Guide](tooling-review.md) · [Test](../tests/tooling-consumer.mjs) · No application settings. Verify the installed CLI with the packed smoke test. |
| eden | 0.3.3 | Metadata | Error handling, pagination and read deadlines use per-call inputs. Library tests cover behavior and there is no app configuration to inspect. |
| enrich | 0.1.9 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Verification inputs belong to individual lookups. Test with host fixtures and keep network probes out of project discovery. |
| hotkeys | 0.1.2 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Bindings depend on active scopes and focused elements. Exercise collisions and input handling in the browser. |
| marketplace | 0.1.12 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Settlement functions consume orders and policy per transaction. The host owns authorization, idempotency and persistence. |
| rapier3d | 0.22.1 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The engine depends on WebAssembly initialization and runtime world state. Exercise the actual simulation target. |
| rendering | 0.15.1 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Material lifetime and visibility depend on the live scene and GPU. Check the Three.js peer and render a representative scene. |
| renown | 0.3.13 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The editor and CLI own tracker setup. Project discovery should leave user history and background services untouched. |
| reports | 0.1.3 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Charts and CSV exports consume caller-provided records. Test escaping, accessibility and permitted fields at export time. |
| svg-parts | 0.1.0-beta.4 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Part discovery depends on SVG geometry and the selected asset. Test names and recoloring on that asset. |
| theme | 0.1.2 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Preference resolution depends on browser storage, CSP and hydration. Check the bootstrap in the rendered page. |
| vue-check | 0.4.1 | Metadata | [Guide](tooling-review.md) · Bun and TypeScript peer checks cover installation. Run the compiler for template and project errors. |
| vue-composables | 0.4.2 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · Check Vue compatibility through its peer range. Exercise hydration and notifications in component tests. |
| vulnerabilities-report | 0.1.7 | Metadata | [Guide](integration-review.md) · [Test](../tests/integrations-consumer.mjs) · The report builder validates evidence supplied at generation time. Check scope and determinations in the reporting pipeline. |
