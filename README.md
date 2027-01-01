# NetFixr

> [!WARNING]
> **NetFixr is still under construction and not ready for use yet.** There are only a few tickets so far, and even those may be incomplete. Feel free to look around, but please wait for the first release before you rely on it.

A browser game that teaches IT troubleshooting. You look after the network of a small office: trace cables, read link lights, use the computers and close tickets.

## Run it

You need Node.js 24 or newer.

```
npm install
npm run dev
```

This starts the client and the game server together. Open:

- http://localhost:5173 to run the game engine in the browser;
- http://localhost:5173/?session=remote to run it on the server.

## Check it

| Command | What it does |
|---|---|
| `npm run check` | Runs all the checks below at once; do this before every commit |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks code rules and layer boundaries |
| `npm run format` | Lays out all code with Prettier; `format:check` only checks it |
| `npm test` | Runs the unit and integration tests |
| `npm run test:coverage` | Same, and fails below 100% branch coverage |
| `npm run test:e2e` | Plays the game in a real browser, with the engine in both places |

The last one needs a browser once: `npx playwright install chromium`.

## Find your way around

| Folder | Contents |
|---|---|
| `packages/engine` | The simulation. Pure and deterministic, no dependencies |
| `packages/content` | Offices and tickets as data files, with texts and model solutions |
| `packages/shared` | Schemas of the data exchanged with the server |
| `apps/web` | React client |
| `apps/server` | Fastify server |
| `docs` | Vision, feasibility study and architecture decisions |

To add a ticket, create a folder in `packages/content/tickets` and register it in `packages/content/src/index.ts`. A ticket starts from a working office in `packages/content/offices` and lists only what is different. Its `roomId` is the room of the user who needs help, which the player sees as the location. Every game begins in the player's own office (`home` in `office.json`), so a model solution has to `move` to another room first. The tests check it automatically: the fault must come from the ticket and not from the office, each of its model solutions must fix it, and the texts must be complete in both languages.

## Translations

Every text for the player is in a JSON file named after its language, next to what it belongs to:

| Texts | Files |
|---|---|
| User interface | `apps/web/src/i18n/<language>.json` |
| Rooms | `packages/content/offices/<office>/<language>.json` |
| Tickets | `packages/content/tickets/<ticket>/<language>.json` |

English is the original. **When you change an English text, change its translations in the same commit**, because no test can tell that a translation is out of date. Missing texts, unknown texts and damaged `{placeholders}` are found by `npm run typecheck` and `npm test`.

To send the texts to a translator, pack them together with the [guide for translators](docs/translating.md). The archive contains the last commit:

```
git archive -o hu.zip HEAD docs/translating.md $(git ls-files '*/en.json' '*/hu.json')
```

To see what has changed in English since an earlier commit, use `git diff <commit> -- '*/en.json'`. When the files come back, unpack them over the project, look through `git diff`, then run `npm run format`, `npm run typecheck` and `npm test`.

To add a language, add it to `locales` in `packages/content/src/index.ts` and put a translated file next to every `en.json`. The type checker lists the places where the new files have to be registered.

## License

Copyright (C) 2027 [nicholas.coder](https://github.com/nicholas-cod3r)

Code: [AGPLv3](LICENSE), version 3 only. The sounds are CC0, see their [credits](apps/web/src/sound/CREDITS.md). Graphics and the texts of the tickets in every language: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
