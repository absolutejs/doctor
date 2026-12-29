# GitHub dataset provider audit

[Dataset GitHub 0.0.6](https://github.com/absolutejs/dataset-adapters/commit/b72b20891f8aeba868a8465c62cc27219deaee0f) ships the provider. Run `absolute-doctor --package @absolutejs/dataset-github --production` with Doctor 0.147.0 or later. The required Discover peer starts at 0.0.6. The installed test uses 0.4.2.

Use `name` or `domain` for `findCompany` and `company` or `domain` for `findPeople`. The adapter tries the domain candidate before the company name. It guesses the organization from the next-to-last hostname component, so verify multipart suffixes manually. A match alone does not prove company identity.

Supply single-line header values, a positive request timeout and a positive member count. Keep tokens in server configuration. The people lookup requests one page of public members, defaulting to 15. Increasing the result limit alone does not expand that page. Zero stops profile lookup. The built-in role filter ignores `roleIntent`. Private membership, current job titles and rate capacity require separate checks.

The [source cases](../tests/provider-cases.json) cover the factory, both lookup methods and ambiguous inputs. The [installed consumer](../tests/dataset-github-consumer.mjs) verifies request headers, domain normalization, early stopping and error classification with synthetic responses. It distinguishes absent records from credential, quota and service failures. It does not query GitHub.
