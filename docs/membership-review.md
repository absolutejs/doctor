# Membership reconciliation

Doctor 0.43 checks Commerce beta.77 membership scopes, removed email setters, grant settings, audit page limits and Stripe subscription identifiers. Run `absolute doctor --commerce --commerce-stripe --production` or use the standalone CLI. Static checks cannot establish ownership or inspect provider credentials.

Before upgrading, stop email writers, install the two membership tables and their unique indexes, and explicitly bind each legacy record to its verified customer, merchant, installation, subscription, price and plan. Never infer access from a historical status. Follow the [Commerce migration guide](https://github.com/absolutejs/commerce#migrating-memberships-in-beta77).

Use the installation-specific reader to run `auditMemberships(db, { ownerKey }, services)` privately. Save only the returned evidence object, then run `absolute doctor --commerce --evidence memberships.json` within one minute. No customer, subscription, order or invoice identifiers belong in the file. A conflict requires private review. Empty or paged results cannot demonstrate complete coverage. Follow each cursor in the host application. Check unassigned legacy rows separately.

Reconcile missing events from fresh provider data. Retry pending allowances with syncMembershipCredit against the original Billing ledger. Check operation receipts separately if ledger data was restored or edited. A successful report only confirms agreement with the provider and recorded delivery state.
