# ADR 0002: How do we access the database?

- **Status:** accepted on 2026-12-29
- **Introduced:** in phase 3; until then the project has no database

## Decision

The server accesses PostgreSQL through the **Drizzle ORM**. For more complex queries, direct, parameterized SQL can be used too.

## Background

The database has a small role: accounts, sessions, progress and saved games, probably 4 to 6 tables. The simulation does not use it, and the tickets are in files.

| Option | Advantage | Disadvantage |
|---|---|---|
| **Drizzle** (chosen) | Typed and close to SQL; the schema is TypeScript, a migration is an SQL file that can be reviewed | Younger and changes more often than Prisma |
| Prisma | Convenient, mature | Its own schema language and code generation, hides the SQL more |
| Kysely | Typed, very close to SQL | Table types and migrations have to be maintained separately |
| Direct SQL | Full control | The types of the results are not checked, more manual work |

## Rules

1. The ORM may appear only in the data access layer of `apps/server`. `packages/engine` knows nothing about it.
2. The command log and the saved game go into a `jsonb` column, searchable data into ordinary columns.
3. We review every migration before it runs.
4. The integration tests run on a real PostgreSQL.
