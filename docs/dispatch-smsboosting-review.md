# Dispatch SMSBoosting

SMSBoosting 0.5.4 reviews four entry points and eight returned methods with Doctor 0.147.0 or later.

- Use an HTTPS gateway URL without embedded credentials, query or fragment. Protect both the password and any signing key. Allocate increasing request sequences across workers. A literal constant cannot do this.
- Use protected Dispatch messaging for an E.164 SMS recipient. Schedule in the host queue. Only a sendsms refusal with status -10 is eligible for failover. Reconcile ambiguous outcomes before attempting another send.
- Raw client submissions take digit strings without the plus sign and up to 1024 characters of content. Batch submissions accept up to 10000 entries. Query up to 200 tracking IDs as strings. Large or computed lists may require runtime review. Redact authenticated GET URLs in logs. Polling consumes inbound messages, so persist them promptly.
- Bind authenticated PUT reports to the same account as the managed inbox. Check admission before processing effects and use a drain limit between 1 and 500. A successful submission report means sent. It cannot establish delivery.

The separate [0.5.3 runtime fix](https://github.com/absolutejs/dispatch-adapters/commit/3e62e6d4dca94975904789855f10448e299a1c4b) rejects malformed gift credit. An array containing 1 previously made an account with zero balance appear ready. The regression failed before the fix. All 11 package tests passed afterward.

Run `bun tests/deep-audits.mjs dispatch-smsboosting`. The installed consumer uses Dispatch 0.14.6 and an offline HTTP gateway. It checks protected sending, long IDs, partial acceptance, failover classification, credit, reports, UTF-8 inbound content and jobs. It also verifies rejection of an invalid calendar date before batch admission. This does not test live account credit or recipient delivery.
