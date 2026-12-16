# Persistence review

Doctor 0.16 recognizes eight store constructors across three packages.

| Package                | Consumer              | Drizzle migration export     | Direct SQL migration export      |
| ---------------------- | --------------------- | ---------------------------- | -------------------------------- |
| Policy 0.5.1           | createPolicyEngine    | policyDrizzleSchema          | policyPostgresSchemaSql          |
| Outcomes 0.4.1         | App-owned store       | outcomesDrizzleSchema        | None                             |
| Agent Reputation 0.4.1 | createAgentReputation | agentReputationDrizzleSchema | agentReputationPostgresSchemaSql |

Run `absolute doctor --policy --agent-reputation --outcomes --production`.
Drizzle factories require a db argument and a compatible drizzle-orm peer.
Direct SQL factories take a client with a query method. Their migration
helpers are root exports. Policy uses a lowercase namespace. Agent Reputation
quotes its schema and accepts mixed case. The manifests share their identifier
patterns with the runtime. Doctor recognizes those two fixed grammars and
never compiles a dependency-supplied regular expression.

A missing argument, a known incompatible store or a missing required driver
fails. Opaque clients and custom stores stay unverified. Connectivity, table
contents and migration state require runtime verification. The direct SQL and
Drizzle implementations use different tables. Plan data movement separately.

A production scan warns about in-process storage and literal
`allowUnverified: true`. It suppresses those advisories in branches excluded
by simple strict NODE_ENV comparisons using unshadowed process.env or Bun.env.
Tests and fixture directories follow the existing source exclusions. Complex
conditions can still warn. A call alone cannot establish live deployment use.

Run `bun run build && bun tests/persistence-consumer.mjs` after scanner changes.
Set ABSOLUTE_SPEC to include the framework CLI. The consumer starts without
Drizzle, installs the compatible peer in a second pass and checks the schema
exports. Package tests exercise persistence against PGlite. Agent Reputation
also runs against a disposable PostgreSQL instance using Bun SQL.
