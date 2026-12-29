# CRM provider audit

[CRM 0.0.10-alpha.20](https://github.com/absolutejs/crm/commit/fc5164ce47901c389139cebfbdeca0abb58ba30d) ships these checks. Use `absolute-doctor --package @absolutejs/crm --production` with Doctor 0.147.0 or later. The optional peers are Health from 0.6.0 to below 0.8.0, Voice from 0.0.22-beta.685 to below 0.1, HubSpot API Client majors 12–14 and jsforce major 3.

## Vendor connections

The [source fixtures](../tests/provider-cases.json) cover the adapter, refresh and webhook configuration factories for Attio, Close, GoHighLevel, HubSpot, Monday, Pipedrive, Salesforce and Zoho. Use a server-side token source. Supply a client with a refresh method and persist the vendor context returned during authorization.

| Vendor | Configuration to verify |
| --- | --- |
| Salesforce | Provide the OAuth instance URL unless injecting a connection. |
| Pipedrive | Retain the API domain returned in the token response. |
| GoHighLevel | Choose a location token and subaccount ID or provide the agency credentials, app and location together. |
| Monday | Configure the contacts board and supply a deals board when using deals. |
| Zoho | Verify the API domain or configured region against the account. |
| Attio, Close and HubSpot | Verify the credential and client against the intended workspace. |

Duplicate webhook registrations replace earlier handlers for a vendor. A permissive verifier accepts every request and fails the production check. Supply a verifier and normalizer for each registration. The runtime test confirms that rejection stops processing before normalization or delivery. A static pass cannot confirm the vendor signature or permissions.

## Storage and sync

- Review automatic PostgreSQL setup in production. Configure a query runner, separate job and change tables, and positive retry and lease limits. SQLite requires execution and prepared statements. Redis queue clients need sorted-set operations as well as the base key and set operations.
- In-memory stores lose state when the process restarts. Use stable idempotency keys and check the job kind, vendor, entity, retry time and attempts. Processing inbound changes requires a local entity store. Set up queue health checks to catch dead letters.
- Keep export concurrency between 1 and 10. Voice capture slot names must be unique across required and optional fields, including defaults. Check the six adapter operations the Voice bridge uses.

## Verification and limits

The [installed consumer](../tests/crm-consumer.mjs) checks in-memory and SQLite deduplication, scheduled retries, exhausted attempts, reopening a SQLite queue, outbound health, rejected credentials, missing inbound storage, webhook rejection, export limits, vendor routing and Voice slots. The package's two opt-in PostgreSQL tests passed against a disposable PostgreSQL 17 database. They cover shared refresh locks and JSON round trips.

The [release inventory](provider-inventory.json) records the health subpath separately from the original census. Coverage spans 46 entry points and 23 client methods. Asynchronous store factories, opaque client objects and dynamic vendor maps require runtime review. The scope excludes exhaustive vendor CRUD, mapping helpers, health description overrides, live Redis, vendor SDK interoperability and real account access.
