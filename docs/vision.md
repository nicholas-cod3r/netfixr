- A game about IT operations, in which the infrastructure of an office has to be looked after.

- It contains:
  
  - a rack cabinet (switch, router, patch panel, server, UPS etc.)
  
  - workstations (Linux, Windows)
  
  - wall outlets, cables
  
  - a printer
  
  - etc.

- The office can be 3D or 2D, whichever is easier to display. The point is that the emphasis is not on the graphics but on the operational tasks.

- The goal is that the player (a student or anyone interested) learns the way of thinking that troubleshooting and operations need, all of it in practice.

- For the more experienced there should be tasks where infrastructure of varying complexity has to be built from scratch.

- Beginners rather need tasks where they extend a working infrastructure or look for faults.

- The graphics should be illustrations, so an exact picture of the devices is not necessary. Where possible, the devices should be illustrative and independent of brands, but where there is no other way (e.g. the Windows desktop) they can be named.

- The player should be able to enter the rooms: e.g. server room, offices, secretariat etc.

- In the rooms they should see the workstations, the devices, the wall sockets and the cabling (power, network).

- In the rack cabinet they should see the devices, from the front and from the rear.

- Depending on their difficulty, the tasks can contain (separately or mixed):
  
  - cabling, physical infrastructure, diagnostic tools (e.g. a UTP cable tester)
  - device configuration (e.g. router, printer)
  - server configuration
  - workstation configuration

- When the player sets up a device, they do not have to see every parameter. A simplified version is enough, with the menu items that the game or the task needs (e.g. a wireless router should offer its basic functions such as WAN, WiFi and DHCP, but no extra functions such as QoS or VPN, unless the task requires them).

- The workstations should run in a simulated, simplified environment, with basic commands.

- For Windows computers a desktop interface would be good too, but here as well the basic settings screens are enough.

- The game is multilingual. It is based on English, with a Hungarian translation in the first round.

- For the initial version the simple infrastructure of a small company is enough, with a few workstations. It should have good tasks and simulated faults.

- Later we extend it with harder, more complex tasks.

- I can also imagine different levels, through which the player can advance.



Development environment:

- VSCode

- Some web language (this still needs a decision!)

- Code: GitHub

Architecture:

- Multi-layered, basically Clean: DB, Entity model, App, Presenter, UI.

- But the features can also follow the vertical slice model.

- Testing that can be automated well is important.

- Common functions such as error handling and logging go into separate shared modules.

- The architecture is not final yet, it needs a decision!

Database:

- needs a decision!

Runtime environment:

- Basically a hosted browser game, but anyone who wants to can host it themselves.

License:

- AGPLv3

- images, graphic elements: some CC SA license
