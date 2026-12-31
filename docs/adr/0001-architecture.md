# ADR 0001: Where should the core of the game run, and in which language should it be written?

- **Status:** accepted on 2026-12-29, confirmed by the prototype of phase 1
- **Background:** [feasibility study](../feasibility.md)

## The decision in short

1. **The core must be able to run both in the browser and on the server.** For practice it runs in the browser, in a later exam mode on the server.
2. **The whole project is written in TypeScript:** React client, Node.js server, shared core.

## What are we deciding?

The *core* is the simulation: it knows what is connected to what, what the fault is, and whether the ticket is solved. There are two separate questions:

- **Where does the core run?** This determines whether the player can read out the hidden fault.
- **In which language is it written?** This does not affect how well the fault is hidden. TypeScript on the server hides it just as well as C#, and C# in the browser can be read out just like TypeScript.

## Starting conditions

| Condition | Consequence |
|---|---|
| An exam mode may be needed later | The core must be able to run on the server |
| During a short network failure the game may stop, but nothing may be lost | Playing offline is an advantage, but not required |
| Development is done mostly by AI, under human direction | Uniform code, fast tests and code that is easy to review matter |
| The expected load is unknown | We have to start cheaply and be able to grow |
| The first version is for independent beginners | The exam mode is not part of the first version |
| The interactive interface is most of the work | The quality of the user interface tools matters a lot |

## Question 1: where should the core run?

| Criterion | Browser only | Server only | Able to run in both places |
|---|---|---|---|
| **Hidden state** | None, the fault can be read out | Always hidden | Hidden in an exam, not in practice |
| **Filtering out false results** | Only if the server can run it too | Comes by itself | By replaying |
| **Response time** | Immediate | Every action is a network request | Immediate in practice |
| **Loss of connection** | Can be played on | Stops, the session has to be saved | Can be played on in practice |
| **Server cost** | Small | Grows with the number of players | Grows only with the number of people taking an exam |
| **Self-hosting** | Simple | Simple, but may need a stronger machine | Simple |
| **Testability** | One mode of running | One mode of running | **Two modes of running**, with the same tests |
| **Exams, teacher interface** | Limited | Good basis | Good basis |
| **Multiplayer mode** | Would have to be rebuilt | Best basis | Possible with the server mode |
| **Initial complexity** | Smallest | Medium: managing sessions | Medium: asynchronous boundary and determinism |

### Assessment

**Browser only:** the simplest, but a dead end if an exam mode is needed.

**Server only:** a serious alternative. It has a single mode of running, nothing has to be replayed or synchronized, and it meets the condition about network failures too. Its price is that every practising player means work for the server, while the load is unknown and practice does not need the fault to be hidden.

**Able to run in both places (recommended):** starts cheaply, and the exam mode can be added without rewriting the engine. Its price is the two modes of running and a few strict rules for the core.

### What the hidden state does not solve

- The tickets are public, so the solution can be looked up in the repository as well. An exam needs randomized tickets that are not public.
- Only supervision protects against someone else or an AI solving the ticket.

## Question 2: in which language?

| Criterion | A: TypeScript throughout | B: C# throughout (Blazor WebAssembly) | C: C# core, React interface |
|---|---|---|---|
| **Runs on the server and in the browser** | Yes, directly | Yes, with the .NET runtime | Yes, but the browser also needs a bridge between the languages |
| **Interactive interface** (dragging cables, terminal, windows) | Strong, many ready-made parts | Medium, needs JavaScript in places | Strong |
| **Modelling the simulation** | Good | Very good | Very good |
| **Type safety at runtime** | None, needs separate checks | Yes | Yes in the core, has to be checked at the boundary |
| **First download** | Smallest | Larger, several MB | Largest if the core runs in the browser |
| **Languages and toolchains** | 1 | 1, with a little JavaScript | 2 |
| **Testability** | Good, one test environment | Good, one test environment | Two test environments, plus tests of the bridge |
| **Development by AI** | Strong: one language, many public examples | Good: one language, strict compiler, fewer examples of interfaces | Weaker: any change can affect two languages |
| **Maintenance** | More external packages, more frequent updates | Fewer external packages, predictable releases | The burden of both |
| **Possible contributors** | Widest circle | Narrower circle | Those who know both |
| **Self-hosting** | One application container | One application container | One application container |

### Data and its uncertainty

- The download of a small Blazor application on .NET 10 is 2.1–2.8 MB compressed [according to one measurement](https://www.csharp-coder.com/2026/08/blazor-webassembly-tutorial-2026-build.html). For React, [a blog](https://sviluppatoremigliore.com/en/blog/blazor-in-production) estimates 100–300 KB. We made no measurements of our own.
- In the 2025 Stack Overflow survey, 43.6% of the respondents used TypeScript and 27.8% used C# ([secondary source](https://fosspost.org/coding/javascript-statistics/)).
- A C# core can run in the browser without Blazor too; this is [documented by Microsoft](https://learn.microsoft.com/en-us/aspnet/core/client-side/dotnet-interop/wasm-browser-app).
- The other ratings are professional judgement, not measurements.

### Assessment

**A (recommended):** most of the work is an interactive interface, and this option is the strongest at that. The shared core runs on both sides without a separate runtime. The lack of types at runtime has to be made up for with schema validation, a strict compiler and lint rules that guard the layer boundaries.

**B:** a good second choice. The modelling is cleaner, and the compiler catches more mistakes. The interface needs more work of our own, and the first load is larger.

**C:** justified only if the core runs exclusively on the server and C# matters more than uniform code. If the core runs in the browser too, the costs of both worlds add up.

## What would change the recommendation?

| If this is true | Then this is better |
|---|---|
| You can review C# code with much more confidence than TypeScript | B |
| The state has to be hidden even in practice | A core that runs only on the server, with language option A or C |
| There will certainly be no exam, leaderboard or certificate | A core that runs only in the browser |

As development is done by AI, being able to review the code is the most important of these: in the end you are the one who has to judge it.

## Rules

1. **The core is pure.** It has no access to the interface, a database, the network, a clock or a random number generator. It gets the time and the random seed from outside.
2. **Every action of the player is a logged command.** The same initial state and log give the same result.
3. **The interface gets only the visible state.** A test checks that the hidden fault is not in it. When the core runs in the browser, this is a design boundary, not protection.
4. **The interface does not know where the core runs.** It talks to it through a common, asynchronous `GameSession` interface.
5. **Saved games are versioned:** version of the ticket and of the engine, seed, command log.

Structure:

```
packages/engine    pure core: model, commands, network, operating system, evaluation
packages/content   tickets and offices as data files, with English and Hungarian texts
packages/shared    error handling, logging, API schemas
apps/web           React interface, in slices by feature
apps/server        Node.js server: login, progress, verification; PostgreSQL
```

The layers in vision.md correspond to this as follows:

| Requested layer | Where is it? |
|---|---|
| Entity model, App | `packages/engine` |
| Presenter | The visible state and the view models of the slices |
| UI | `apps/web` |
| DB | `apps/server` |

## Consequences

**Advantages**
- Cheap to start, practice puts hardly any load on the server.
- The exam mode can be added later.
- The command log serves verification, feedback on the method and the reproduction of bugs at the same time.

**Disadvantages**
- Determinism and the layer boundaries need constant attention.
- In practice mode the fault can be read out of the browser.
- When the engine changes, old command logs can become invalid.

## Result of the prototype in phase 1

Ticket 2 (unplugged patch cable) can be played through with a local session and with a server session.

| Condition | Met? | What proves it? |
|---|---|---|
| The same steps give the same result in both places | yes | `apps/server/src/app.test.ts` compares the two step by step; Playwright plays it through in both modes |
| The interface does not branch by where the core runs | yes | Only `apps/web/src/main.tsx` chooses; in the interface a lint rule forbids the internal parts of the engine |
| The hidden fault is not in the responses of the server | yes | `apps/server/src/app.test.ts`, and the schema of the responses rejects every unknown field |

The complete JavaScript bundle of the client is about 103 KB compressed.

### What still has to be solved for the exam mode

- **Today the content of the ticket is in the client too**, even when playing on the server, because the texts and the initial state are in one package. For an exam ticket the text has to come from the server, and the initial state must not get into the client.
- **The server sessions live in memory**, so they are lost when the server restarts. They can be restored from the command log if we save it in a database.
