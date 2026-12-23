# Linked account migration

Run Doctor with the production flag for Linked Providers, Auth and each installed connector. Inspect dynamic configuration at the host, including the authority that supplies tenant, owner, binding, external account, purpose, scopes and permission checks. Verify that stores protect tokens and use authoritative reads. Never supply an offline resolver to live work.

For Auth 0.118 install LINKED_ACCOUNT_SQL and restrict writers. Stop legacy refreshers, then review each existing account against independent evidence. Adopt only active credentials with verified ownership, permissions and provider identity. Reconnect when evidence is incomplete. Exercise concurrent refresh, revocation during rotation and lost completion on a disposable database before rollout.

A pending refresh blocks further access. Reconcile its claim and the provider result with stopped workers. Confirm verified credentials through reviewLinkedAccount or revoke and reauthorize. Lease deadlines do not revoke already issued tokens at the provider.
