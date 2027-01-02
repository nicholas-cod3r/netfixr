# NetFixr: feasibility study

Based on [vision.md](vision.md).

## Summary

NetFixr is an educational browser game. The player learns troubleshooting and operations on the IT infrastructure of a small office.

**The game is feasible**, and it does not need real virtual machines: a simplified simulation of our own is enough. Most of the work is in the simulation and in the content of the tickets, not in the graphics.

The whole project is written in TypeScript, and the core of the game can run both in the browser and on the server. The reasons are in [architecture decision 0001](adr/0001-architecture.md).

## Similar projects

| Project | What it can do | How NetFixr differs |
|---|---|---|
| [BouazizFortas95/network-simulator](https://github.com/BouazizFortas95/network-simulator) (MIT) | 3D office, cabling, DHCP, DNS, WiFi, VLAN, missions and faults | Its description mentions no operating system simulation, server configuration or printer |
| [michael-borck/netsim](https://github.com/michael-borck/netsim) (MIT) | TypeScript network engine independent of the interface, Linux commands, automatic evaluation | No office, rack or Windows |
| [netsim.dev](https://netsim.dev/) (AGPL-3.0) | Command line of switches and routers, 33 guided labs | Deals only with networks |
| Steam games, for example [Data Center Simulator](https://store.steampowered.com/app/4535710) | Data center, cabling | Most of the games we found are set in a data center, not in a small office |

We found none that covers the whole operation of a small office, from the cable through the workstation and the server to the printer. The search was not exhaustive. We looked at the projects by their descriptions and did not try them out.

## Feasibility by area

| Area | Difficulty | Note |
|---|---|---|
| Rooms, rack from the front and the rear, cabling | medium | Much cheaper in 2D than in 3D |
| Network (link, IP, DHCP, DNS, NAT) | medium | Pure logic, easy to test |
| Router and printer settings | easy | Forms on top of the shared state |
| Linux terminal | medium | With a small set of commands of our own |
| Windows desktop | medium to hard | Gets out of hand without strict limits |
| Tickets that build from scratch | hard | There are many right solutions, the end state has to be checked |
| Tickets in two languages | continuous work | The largest item in the long run |

## Decisions and their reasons

| Topic | Decision | Why? |
|---|---|---|
| Display | 2D, SVG: floor plan, room view, rack from the front and the rear | Quick to make, runs on weak computers too, easy to test |
| Simulation | Our own simplified, state-based engine | Cables, power, operating systems and printers can be handled in a single model |
| Server | A thin server from the beginning | Accounts and saving progress will need it |
| Database | PostgreSQL | Good JSON support for saved games, schema updates that can be rolled back |
| Data access | Drizzle ORM | Typed and close to SQL, see [ADR 0002](adr/0002-data-access.md) |
| Storing tickets | In version-controlled files, not in a database | They can be reviewed and tested automatically |
| Code organization | Clean core, surrounded by vertical slice features | The core can be tested quickly, features can be extended in one place |
| Audience | Independent beginners | No teacher interface is needed right away |
| Devices to play on | Desktop computers and tablets first | Cabling and the simulated desktops need a large screen |
| Operating systems | Only what a ticket uses gets built | Keeps the size manageable |
| Gameplay | Tickets | This is the closest to real operations work |
| Evaluation | A working end state | Several good solutions are valid |
| Protection against cheating | The server replays the command log; an exam mode may be needed later | False results can be filtered out with little work |
| Cabling | Connecting ports, cable types, LEDs, cable tester; no crimping | Reproduces real physical troubleshooting |
| Language of the code and the documentation | English | One language for everyone who contributes |
| License of the ticket texts | CC BY-SA 4.0 | The same as that of the graphics; anyone may translate and extend them |

## The first version

- **Location:** the player's own office, open-plan office, secretariat, manager's office, server room.
- **Devices:** one rack (patch panel, switch, router, UPS), five workstations with Windows and Linux, one network printer, and the connection of the internet provider. WiFi with a laptop and an access point comes in phase 3.
- **Tools:** cable tester, admin laptop, spare cable.
- **Content:** 10 tickets.

| # | Ticket | Area | Status |
|---|---|---|---|
| 1 | The computer does not start: unplugged power cable | physical | done |
| 2 | No internet: unplugged patch cable | physical | done |
| 3 | Broken wire in the wall cable | cable tester | done |
| 4 | Wrong static IP address | Windows | done |
| 5 | There is an IP address but no name resolution: wrong DNS | Linux | done |
| 6 | The new computer gets no address: the DHCP range is full | router | done |
| 7 | Nobody can print: the printer got a new address | printer, DHCP | done |
| 8 | Connecting a new workstation from end to end | physical, Windows, printer | done |
| 9 | The WiFi password has changed | WiFi, router | planned |
| 10 | Weak WiFi signal: installing an access point | physical, WiFi | planned |

## Phases

| Phase | Result | Status |
|---|---|---|
| 0. Decision | This document and the architecture decision | done |
| 1. Technical prototype | Ticket 2 can be played through, with a local and with a server session | done |
| 2. Engine and tools | Tickets 1 to 6 can be played through without an account | done |
| 3. Printer, new workstation and WiFi | Tickets 7 to 10 can be played through | in progress |
| 4. Accounts, progress and more content | Not decided yet | to be rethought completely after phase 3 |

Ideas for phase 4, none of them decided:

- accounts with little personal data, because minors may play too: nickname and password, optional e-mail, recovery code;
- how much can be played as a guest;
- saving progress, and checking the results on the server;
- whether there are levels, and how the tickets are arranged;
- feedback on the method;
- more tickets, such as a file sharing service that has stopped, or two DHCP servers on the network;
- tests on a touch screen.

Releasing and self-hosting are later tasks. The planned solution is a Docker Compose package with the application and PostgreSQL.

## Testing

| Layer | What does it prove? | Amount |
|---|---|---|
| Unit test | Every functional branch is right: success, error, edge case | Many, this is the main line of defence |
| Ticket test on the engine, without a browser | The ticket is faulty at the start, its model solutions solve it, the tips lead along each of them, it is complete in both languages | Automatic for each ticket |
| Integration test | The API and a real PostgreSQL work together | A few for each endpoint |
| Playthrough in a browser (Playwright) | The modules fit together, the game can be played through | Few |

- A feature counts as done only together with its tests.
- Every fixed bug gets a test that fails without the fix.
- Every branch of the engine is covered, exceptions need a reason. Branch coverage is measured by `npm run check`.
- Playwright does not repeat the unit tests.

## Risks

| Risk | How we handle it |
|---|---|
| The Windows simulation gets out of hand | We build only screens that a ticket uses |
| Content is made more slowly than code | A file format and automatic ticket checks from the very beginning |
| A change of the engine breaks old saved games | Versioned saved games; if the versions differ, the ticket can be restarted |
| The solutions can be read out of the open code | Accepted for practice; an exam needs randomized tickets that are not public |
| Personal data of minors | Little data, accounts that can be deleted, legal check before launch |
| Trademarks | Our own icons; Windows appears only as a name, without its logo |
| The terms of the AGPLv3 for use over a network | The game should have a visible link to the source code of the running version |

## Open questions

None of them blocks phase 3. Unless something else is wanted, we go on with the default.

| Question | Default |
|---|---|
| Who makes the graphics? | A simple SVG set of our own |
| Should tips carry a penalty? | Not yet. The game already keeps how much the player has been told about each step |
| Should there be levels? | No default, decided in phase 4 |

## Tracking the requirements

| Requirement | Status | Where does it appear? |
|---|---|---|
| Rack, workstations, outlets, cables, printer | decided | Devices of the first version |
| 2D or 3D | decided | 2D |
| Teaching the troubleshooting way of thinking | decided | Tickets with tips, which always tell the next step; feedback on the method is an idea for phase 4 |
| Troubleshooting and extension for beginners | decided | Tickets 1 to 10 |
| Building from scratch for advanced players | postponed | After the first version |
| Illustrative graphics independent of brands | decided | Our own SVG set |
| Rooms to enter, visible devices and cables (power, network) | decided | Floor plan and room view |
| Rack from the front and the rear | decided | Rack view |
| Cabling and diagnostic tools | decided | Tickets 1 to 3, cable tester |
| Device and workstation configuration | decided | Tickets 4 to 10 |
| Server configuration | open | Phase 4 |
| Simplified settings screens | decided | Only the menu items the ticket needs |
| Simulated workstation with basic commands | decided | Linux terminal and Windows command prompt |
| Windows desktop with basic settings | decided | Phase 2 |
| Multiple languages, based on English with a Hungarian translation | decided | The ticket test checks both languages |
| Infrastructure of a small office in the first version | decided | The first version |
| Harder tasks later | postponed | After the first version |
| Levels | open | Phase 4 |
| VSCode and GitHub | decided | As required |
| Web language | decided: TypeScript | [ADR 0001](adr/0001-architecture.md) |
| Clean layers, vertical slices | decided | Clean core, surrounded by slices |
| Where the core runs | decided: browser and server | [ADR 0001](adr/0001-architecture.md) |
| Testing that can be automated | decided | "Testing" section |
| Common error handling and logging | decided | Separate shared module |
| Database | decided | PostgreSQL, Drizzle |
| Hosted browser game | decided | Browser client and thin server |
| Self-hosting | postponed | Docker Compose, together with the release |
| AGPLv3 for the code, CC SA for the images | decided | CC BY-SA 4.0 for the images |
