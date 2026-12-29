# Git package audit

Run `bun tests/deep-audits.mjs git` to verify the npm archive, 170 source examples and the installed consumer. The checks span 55 imports and 15 returned methods.

## Which account and repository will the operation use?

- Supply the scoped linked credential resolver with its listing, resolution, access token and failure reporting methods. Review synthetic mode in production. Set the correct Gitea instance and use HTTPS for linked requests. Pass the owner reference separately from the host's repository identifier.
- GitLab accepts a project ID or path. Gitea and Bitbucket use owner/repository. Azure DevOps uses organization/project/repository. GitHub App lookups require both installation and repository IDs.
- Compare the saved revision to the authorized repository and allowed refs. An omitted or empty ref list permits all refs. Set checkout limits deliberately. Keep tokens out of literal configuration and logs.
- Match GitHub check status to its conclusion. Supply a head SHA for merges. Review installation token scopes, check output, review comments and issue receipt storage. An ambiguous issue submission needs reconciliation against the recorded operation.
- Review webhook delivery and health wiring separately. Static checks cannot establish signature validity, granted access, remote state or the safety of checked-out content.

## Release evidence

[Runtime 0.33.2](https://github.com/absolutejs/git/pull/20) addresses six reproduced failures. A single listed identity stays selected. Resolved credentials must match the requested owner, connector and selected account or binding. GitHub repository lookup now returns the linked account ID, and creation refuses an inconsistent account before making a provider request.

[Provider 0.33.3](https://github.com/absolutejs/git/pull/21) adds the source checks. Both builds passed the export checks and 131 tests. The installed consumer verifies revision policy, check verdicts, a two-request GitHub lookup, fresh leases, redirect handling and mismatched accounts across all five hosts. It uses fixture identities and local transports. No remote repository was modified by the consumer.
