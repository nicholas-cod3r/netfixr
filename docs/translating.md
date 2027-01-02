# Translating NetFixr

NetFixr is a browser game in which the player looks after the network of a small office. Thank you for helping to translate it!

The texts of the tickets are published under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), the other texts under the [AGPLv3](../LICENSE) like the code. The same applies to your translation.

## The files

Every text is in a JSON file named after its language: `en.json` is the English original, and the file next to it, such as `hu.json`, is a translation of it.

| Files | What they contain |
|---|---|
| `apps/web/src/i18n/` | Buttons, labels and messages of the game |
| `packages/content/offices/…/` | Names of the rooms, and the tips that suit every ticket |
| `packages/content/tickets/…/` | One folder for each ticket: its title, the user's message, what the player has to know (`briefing`), and the tips (`hints`) |

## The rules

- **Translate only the text after the colon.** The name before it stays as it is: `"retry": "Try again"` becomes, in German, `"retry": "Erneut versuchen"`.
- **Keep the parts in braces exactly as they are.** The game replaces `{device}` with a name such as `PC-01`. You may move them to where your language needs them, but each one has to stay. In the tickets, a part with a dot is the name of a room, of which you may use another form, see below.
- **Do not translate** `NetFixr`, names of devices (`PC-01`, `MASTER`, `REMOTE`) and addresses (`192.168.1.1`). What the game's computers show on their screens, such as `Network & internet`, is always English. The text of a website is not part of the computer, so translate it like any other text.
- **Straight double quotes end a text.** Use the quotation marks of your language inside a text, or write `\"`.
- **Leave file names and folders as they are**, and save the files as UTF-8.
- **Address the player as a colleague**, informally if your language makes a difference.

## Rooms and devices in the tickets

The tickets do not contain the names of the rooms and the devices, so that these can be changed in one place.

- `{pc-01}` becomes what is written on the device: `PC-01`. If your language adds an ending to it, write that after the brace, as Hungarian does: `{pc-01}-en`.
- `{server-room.in}` becomes a whole phrase: "in the server room". You write these phrases in `packages/content/offices/…/`, where every room has its `name` and the other forms of it:

  ```json
  "server-room": { "name": "Szerverszoba", "in": "a szerverszobában", "into": "a szerverszobába" }
  ```

  Put neither a preposition nor an article before the brace. If your language needs a form that English does not have, add it to every room, and use it in the same way. At the start of a sentence the game makes the first letter a capital.

## The tips

Each tip is a list of one or two texts. The first one tells the player what to look at and how to find out what is needed. The second one, which the player has to ask for, gives the exact values. They are shown below each other. Keep them apart: nothing that only the second one tells should get into the first one. `\n` begins a new line within a text: keep the same lines in the translation.

In a new language, set `languageName` in `apps/web/src/i18n/` to the name of the language in the language itself, such as `Deutsch`.

## Where the short texts appear

These are in `apps/web/src/i18n/`. Many of them are read aloud by screen readers and shown when the mouse is over something.

| Text | Where it is used |
|---|---|
| `cable` | Name of a cable. It is put into `cableEnd` and `selectedCable` |
| `end` | Name of one end or plug of a cable. It is put into `cableEnd` |
| `cableEnd` | `{place}` is a text from `port`. The first letter is capitalized by the game |
| `takeOut`, `bringHere`, `putAway` | What a click does with a tool, after its name: "Cable tester, MASTER: put away" |
| `bringHere` | `{room}` is the name of the room where the tool is now |
| `lamps` | `{lamps}` is a list of numbers, such as "2, 8" |
| `port.network` | The link light is the small lamp of a network port |
| `port.outlet` | `{label}` is the number of the outlet |
| `statuses` | State of a ticket in the list |
| `commandLine` | Name of the field where the player types a command |
| `openHint` | Button that shows what to do next |
| `moreHint` | The key on the tip, which asks for its second text |
| `briefing` | Title above what the player has to know for the ticket |
| `whichLine` | A line is a cable inside the wall |
| `notices` | What the game says after the player has done something |
