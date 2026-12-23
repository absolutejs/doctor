# Email delivery and mailbox review

Use Doctor in production mode for Email and RAG. Review visible credential leases, tenant and mailbox scope, send and webhook authorization, durable execution, checkpoint acceptance and cursor protection. Dynamic factories need host verification. Parsing helpers only normalize input.

Before upgrading Email to 0.15, stop old workers and reconcile sends, accepted webhook IDs and cursors offline. Require exact business keys, protected Reliability results and independent review evidence. Persist accepted pages with the checkpoint transaction. Exercise duplicate delivery, credential revocation, expired cursors and interrupted receipt storage. Verify that only signed Resend events can deliver content and that authenticated Graph and Gmail hints only wake authoritative sync.

RAG 0.38 requires fresh host leases for live readers. Check broker permission for every provider request. Keep replayable mailbox acceptance separate from indexing and protect retrieved content through the host retention policy.
