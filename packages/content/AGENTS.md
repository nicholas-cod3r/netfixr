# Making a ticket

A ticket is a folder in `tickets/` with four files. There is no code in it. The best start is to read a finished one: `no-free-address` has all that is described here.

| File | What is in it |
|---|---|
| `ticket.json` | What is broken, when it is solved, and the steps of the tips |
| `en.json`, `hu.json` | Every text for the player |
| `solutions.json` | The commands that solve it, in every possible way |

## The order of the work

1. **Plan the lesson.** What is broken, how does the player find out, and what are the ways to repair it? Use what the engine can already do. If it is not enough, the engine comes first, with its own tests.
2. **Write `ticket.json`.** It starts from the working office in `offices/` and lists only what is different: `cables` and `devices`. The fault must come from here alone. `roomId` is the room of the user who needs help, never the player's own.
3. **Write the solutions**, then the steps of the tips, then the texts.
4. **Register it** in `src/index.ts`, in the place where the player should meet it.
5. **Check it.** `npx vitest run --project node packages/content` takes a second and finds most mistakes: the ticket tests need no change for a new ticket. Then play it once in the browser, asking for a tip before every step (with `npm run dev`, a click on the tip button with Shift shows all the tips of the ticket at once), and run `npm run check`.

When you change a ticket that exists, raise its `version`. When you change `office.json`, raise the `version` there.

## Tips

When the player asks for a tip, the game goes through `hints` from the top, and tells the first step that is **not done in the present state of the office**. It does not know what the player has clicked. That is why it never gets confused, whatever the order of the work is, and why a step comes back when the player undoes it.

```json
"hints": [
  { "until": [{ "type": "isOnline", "deviceId": "router-01" }] },
  { "until": [{ "type": "isRunning", "deviceId": "pc-02" }] },
  { "until": [{ "type": "hasLink", "deviceId": "pc-02" }] },
  {
    "id": "address",
    "until": [{ "type": "canReach", "deviceId": "pc-02", "target": "192.168.1.1" }]
  }
]
```

A step is done as soon as **any** of its `until` conditions is true. The conditions are described at `Condition` in `packages/engine/src/model.ts`.

- **One step is one task that the game can check.** If the player only has to look at something, there is nothing to check: write it into the tip of the task that follows from it.
- **Steps without an `id` are shared.** Their text is in `offices/small-office/<language>.json`, and suits every ticket. They are for what the player may break on the way: put `isOnline` of the router first, then `isRunning` and `hasLink` of every computer and printer that the goals need. Only leave out what your own steps already cover. There is a shared text for `isOnline`, `isRunning`, `hasLink`, and for `canReach` a website.
- **The order is the order in which the work makes sense:** electricity, cables, settings, then whatever depends on them. Do not put a step before another one that it needs.
- **Every goal needs a step with that goal as its only condition.** Otherwise there would be a moment when the game has nothing to say. The loader checks this.
- **Use more conditions when the player can do without the step.** In `broken-wall-cable` the wall cable need not be repaired if the computer is moved to the other line, so the step is also done by that.
- **A step may be done at the beginning**, and only matter after a mistake or a later step. Examples: `renew` in `no-free-address`, `address` in `no-name-resolution`.

### Two levels

Each tip has one or two texts: `"range": ["the method", "the exact values"]`. The player gets the first one, and has to ask again for the second. Asking may cost points later, so **both have to be worth it**.

1. **The method:** what is wrong, where to look, and how to find out the right value. It does not tell the value.
2. **The exact values:** what to type or click, letter by letter. It does not repeat the first text, because both can be seen together.

Leave out the second one when it would add nothing. Then the player is not offered one.

Put two or more values, or commands to type, on lines of their own with `\n`, without a full stop after them: `"IP address: 192.168.1.22 (free)\nSubnet mask: 255.255.255.0"`. Nobody can then take the full stop for a part of the value. Whole sentences stay running text.

| | First level | Second level |
|---|---|---|
| Good | Compare the first and the last address that the router may give with those that it has already given. None is left, so the new computer gets nothing. Extend the range. | Change "Last address" to 192.168.1.199, then click "Save". |
| Bad: says nothing | Something is wrong with the router. | Check its settings. |
| Bad: gives it all away | Set the last address to 192.168.1.199. | Click "Save". |

## Texts

| Text | What belongs there |
|---|---|
| `title` | The problem as the user sees it, never the cause |
| `description` | The user's own message, in quotation marks. Users do not know the cause, but what they mention can be a clue |
| `briefing` | What the player has to know and cannot find out, such as how the addresses of this office are given, and when to close the ticket. It is shown with the ticket, so it must not help with the solution |
| `hints` | The tips, by the `id` of the step |

- **Never write out the name of a room or a device.** They may be renamed. Write `{pc-01}` for what is written on a device, and `{server-room.in}` or `{server-room.into}` for a room. These are whole phrases, such as "in the server room" or "a szerverszobában", so put neither a preposition nor an article before them. At the start of a sentence the first letter becomes a capital by itself. The forms are in `offices/small-office/<language>.json`; if a language needs another one, add it there.
- In Hungarian, endings follow a device with a hyphen: `{pc-01}-en`, `{pc-05}-ön`.
- The marks of the lines (`W3`) and the IP addresses are written out.
- **What the simulated computers show is always English.** Copy it letter by letter from `apps/web/src`, also into the Hungarian text: „Command Prompt”, „Last address”. The exception is what a website says, which is in the language of the game.
- What the game itself shows, such as "Call the technician", is different in each language. See `apps/web/src/i18n`.
- Simple words and short sentences. Explain a technical term where it first matters.
- The tips have the same number of levels in every language.

## Solutions

Every entry is a list of commands, as the player would send them. The last command, and none before it, has to solve the ticket. A game begins in the player's own office, so most solutions `move` first.

- Write one for **every way** in which the ticket can be solved, not only for the best one. The tests follow each of them, and report a tip that asks for something that this way does without.
- Every step with an `id` has to come up in at least one solution. For a step that matters only after a mistake, add a detour with that mistake, such as `gateway-forgotten` in `wrong-ip-address`.

## Common mistakes

- The `version` was not raised after a change.
- The IP address in a tip is already used by another device, or the address that the router gives is different from what the tip says. Play it.
- A tip names a button that does not exist, or has another name.
- Only one of the two languages was changed.
- The ticket can also be solved in a way that the author has not thought of, and the tips insist on the other one.
