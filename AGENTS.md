# Working on NetFixr

A browser game that teaches IT troubleshooting. The [README](README.md) tells how to run it and what is in which folder.

- Run `npm run check` before you call something done. It runs the type checker, the linter, the formatter check, the tests with coverage and the browser tests. Coverage has to stay at 100%.
- Follow the rules of [ADR 0001](docs/adr/0001-architecture.md#rules): the engine is pure and deterministic, every action of the player is a logged command, and the UI only gets what the player can see.
- Code, comments, documentation and the original of every text are in English. When you change an English text, change its translations (`hu.json`) as well.
- **Before you add or change a ticket, read [packages/content/AGENTS.md](packages/content/AGENTS.md).**
