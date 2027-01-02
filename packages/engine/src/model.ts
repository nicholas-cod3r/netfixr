import { settleAddresses } from './dhcp.ts'
import { startOnts } from './ont.ts'
import { switchOffUnpowered } from './power.ts'

/** The complete truth about the simulated office. Never hand this to the UI: see `observe`. */

/** The two halves of a cable tester. */
export type TesterKind = 'testerMain' | 'testerRemote'

/** Carried around by the player. */
export type ToolKind = TesterKind | 'laptop' | 'patchCable'

export type DeviceKind =
  | 'workstation'
  /**
   * Belongs to the player, who carries it around.
   *
   * Simplification: its battery never runs down, so it needs no electricity.
   */
  | 'laptop'
  | 'wallSocket'
  | 'patchPanel'
  | 'switch'
  | 'router'
  /** Where the optical fibre of the internet provider comes into the room, out of reach. */
  | 'fibreEntry'
  /** The box of the internet provider, which turns light into electric signals. It only talks to a router. */
  | 'ont'
  | 'printer'
  | 'powerOutlet'
  | 'powerStrip'
  | 'ups'
  | TesterKind

/**
 * `schuko` and `c13` are outlets that give electricity, an `inlet` takes it. So does a `captive` one,
 * but its cable is part of the device and cannot be pulled out. The fibre
 * of the internet provider is `captive` at its far end, and has an `sc` plug at the other.
 */
export type Connector = 'rj45' | 'sc' | 'inlet' | 'captive' | 'schuko' | 'c13'

export interface Port {
  readonly id: string
  readonly label: string
  /** RJ45 when left out. */
  readonly connector?: Connector
  /** Passive devices only: the port on the other side that this one is wired through to. */
  readonly through?: string
  /** Terminated in the wall or behind the panel: the player can neither see nor touch it. */
  readonly concealed?: boolean
  /** Routers only: leads to the internet. The others belong to the local network. */
  readonly wan?: boolean
}

export interface NetworkConfig {
  readonly ip: string
  readonly prefix: number
  readonly gateway?: string
  /** Asked for the addresses of names, in this order. */
  readonly dns?: readonly string[]
}

export interface RouterSettings {
  /** Given by the internet provider. Everybody behind the router shares it, which is called NAT. */
  readonly internetIp: string
  /** Whether the router gives addresses to the devices that ask for one, and which ones. */
  readonly dhcp: { readonly enabled: boolean; readonly first: string; readonly last: string }
  /** The addresses that are kept for certain devices. */
  readonly reservations: readonly Reservation[]
  /** The addresses that have been given, also to devices that do not belong to the office. */
  readonly leases: readonly Lease[]
}

export interface Reservation {
  readonly mac: string
  readonly ip: string
}

export interface Lease extends Reservation {
  /** What the device calls itself. */
  readonly name: string
}

/** What a computer or a printer shows of its network settings. */
export interface NetworkInfo {
  /** Cannot be changed. A router tells the devices apart by it. */
  readonly mac: string
  /** Assigned by a router, not set by hand. */
  readonly automatic: boolean
  /** Empty when it has none, just as the other two. */
  readonly ip: string
  readonly mask: string
  readonly gateway: string
  readonly dns: readonly string[]
  /**
   * `conflict`: another device on the network has the same address. `connected` also means that the
   * internet can be reached by name, which a computer finds out by itself.
   */
  readonly status: 'connected' | 'noInternet' | 'disconnected' | 'conflict'
}

export type OperatingSystem = 'windows' | 'linux'

/**
 * The printer that has been added to a computer. All that the computer knows about it is where it is.
 *
 * Simplification: there can only be one, and only on Windows.
 */
export interface PrinterSettings {
  readonly address: string
}

/** Installed beside the system that is running, with settings of its own. */
export interface OtherSystem {
  readonly system: OperatingSystem
  readonly network?: NetworkConfig
  readonly automatic?: boolean
  readonly printer?: PrinterSettings
}

export interface Device {
  readonly id: string
  readonly kind: DeviceKind
  /** Tools only: left out while they are in the player's bag. */
  readonly roomId?: string
  readonly label: string
  /** Routers only: the address printed on it. It stays the same when the settings are changed. */
  readonly sticker?: string
  readonly ports: readonly Port[]
  readonly network?: NetworkConfig
  /** Computers and printers only: written with capitals and colons. */
  readonly mac?: string
  /** Computers and printers only: `network` is given by a router. It is left out until it is there. */
  readonly automatic?: boolean
  /** Computers only. Windows when left out. */
  readonly system?: OperatingSystem
  /** Computers with two systems only. The player chooses between them when the computer starts. */
  readonly otherSystem?: OtherSystem
  /** Computers only. */
  readonly printer?: PrinterSettings
  /** Routers only. A router also answers questions about names. */
  readonly router?: RouterSettings
  /** Devices with a power button or switch only: whether it is on. The others run on their own. */
  readonly on?: boolean
}

/** A router that has an address on the local network. */
export type Router = Device & { readonly network: NetworkConfig; readonly router: RouterSettings }

export interface PortRef {
  readonly deviceId: string
  readonly portId: string
}

export type CableEnd = PortRef | null

export interface Cable {
  readonly id: string
  /**
   * All but the `fixed` ones, which run inside the walls, can be moved by the player. A `power` cable
   * goes from a Schuko outlet to a device. A `cord` belongs to a power strip and goes into a C13 outlet,
   * which is what a UPS has. A `fibre` cable carries light instead of electricity.
   */
  readonly kind: 'patch' | 'fibre' | 'power' | 'cord' | 'fixed'
  /**
   * Movable cables only: where the cable, including a loose end, can be found. Left out while a spare
   * one is in the player's bag.
   */
  readonly roomId?: string
  /** Patch cables only: it does not belong to the office, the player carries it around like a tool. */
  readonly spare?: boolean
  readonly ends: readonly [CableEnd, CableEnd]
  /** Network cables only: those of the eight wires that are interrupted, by their number from 1. */
  readonly brokenWires?: readonly number[]
}

export interface Room {
  readonly id: string
}

export type PingOutcome = 'reply' | 'timedOut' | 'hostUnreachable' | 'transmitFailed'

/** The simulated system speaks English in every language of the game, as a real one often would. */
export interface TerminalEntry {
  readonly prompt: string
  readonly input: string
  readonly output: readonly string[]
  /** Everything up to this one has been removed from the screen. */
  readonly clear?: true
}

/** A file that the player has opened on the command line. */
export interface Editor {
  readonly path: string
  readonly asRoot: boolean
}

/** A ping that has not finished yet. */
export interface RunningPing {
  /** As the player has typed it. */
  readonly host: string
  readonly address: number
  /** Left out when it goes on until it is stopped. */
  readonly count?: number
  readonly sent: number
  readonly received: number
}

/**
 * A ping that goes on by itself after a while. `noNeighbour`: nobody on the local network says that the
 * address is theirs. `noAnswer`: it is waited for in vain.
 */
export interface WaitingPing {
  readonly deviceId: string
  readonly phase: 'nextPacket' | 'noNeighbour' | 'noAnswer'
  readonly sent: number
}

/** A page that a computer is sending to its printer. It comes out by itself after a while. */
export interface WaitingPage {
  readonly deviceId: string
  readonly phase: 'sendingPage'
  /** How many pages of the computer have come out before. */
  readonly printed: number
}

/** A printer that has been turned on and is still getting warm. */
export interface WaitingPrinter {
  readonly deviceId: string
  readonly phase: 'warmingUp'
  /** How many times it has been started, as in the state. */
  readonly starts: number
}

export interface Terminal {
  readonly entries: readonly TerminalEntry[]
  /** Linux only: where the player is among the files. */
  readonly directory: string
  readonly editor?: Editor
  /** Present while it runs. Nothing else can be run meanwhile. */
  readonly ping?: RunningPing
}

/**
 * After it has got power, an ONT starts up, then it registers with the internet provider. Only after that
 * is there internet. `lost`: no light arrives.
 */
export type OntPhase = 'starting' | 'registering' | 'online' | 'lost'

/** An ONT that gets on by itself after a while. */
export interface WaitingOnt {
  readonly deviceId: string
  readonly phase: 'starting' | 'registering'
}

/** How much of a tip the player has been given: the way to go, and then also the exact values. */
export type HintLevel = 1 | 2

/** What the player has been told. */
export interface Hint {
  /** One of the steps of the scenario, or `SOLVED`. */
  readonly stepId: string
  readonly level: HintLevel
}

export interface GameState {
  readonly rooms: readonly Room[]
  readonly currentRoomId: string
  readonly devices: readonly Device[]
  readonly cables: readonly Cable[]
  readonly terminals: Readonly<Record<string, Terminal>>
  /** Linux computers only: the text of the files that the player has saved, by device and path. */
  readonly files: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** The address that has been opened in the browser of each computer. */
  readonly browsers: Readonly<Record<string, string>>
  /** How many times each device has been started since the beginning of the game. */
  readonly starts: Readonly<Record<string, number>>
  /** The ONTs that have power. */
  readonly onts: Readonly<Record<string, OntPhase>>
  /** Which start of each printer was the last one after which it got warm, as counted in `starts`. */
  readonly warmedUp: Readonly<Record<string, number>>
  /** How many pages each computer has not sent to its printer yet. */
  readonly waitingPages: Readonly<Record<string, number>>
  /** How many pages of each computer have come out of a printer, also if they have been thrown away. */
  readonly sentPages: Readonly<Record<string, number>>
  /** The pages that lie on each printer, the last one on top: the names of the computers on them. */
  readonly printedPages: Readonly<Record<string, readonly string[]>>
  /** As in the scenario. They tell what the player should do next. */
  readonly goals: readonly Goal[]
  readonly hints: readonly HintStep[]
  /** How much the player has been told about each step so far. */
  readonly hintLevels: Readonly<Record<string, HintLevel>>
  /** The last one of these. */
  readonly hint?: Hint
}

export type Goal =
  | { readonly type: 'isRunning'; readonly deviceId: string }
  | {
      readonly type: 'canReach'
      readonly deviceId: string
      /** An address or a name. */
      readonly target: string
    }
  /** What the computer prints comes out of that printer. */
  | { readonly type: 'canPrint'; readonly deviceId: string; readonly printerId: string }

/** What can be said about the office. The goals are some of these, the others are only for the tips. */
export type Condition =
  | Goal
  /** It gets electricity, also if it is turned off. */
  | { readonly type: 'hasPower'; readonly deviceId: string }
  | { readonly type: 'hasLink'; readonly deviceId: string }
  /** There is a cable in the port, and the other end of the cable is plugged in as well. */
  | { readonly type: 'isConnected'; readonly deviceId: string; readonly portId: string }
  /** No wire of the cable is interrupted. */
  | { readonly type: 'isSound'; readonly cableId: string }
  /** The router gives internet to the office, at the address that is printed on it. */
  | { readonly type: 'isOnline'; readonly deviceId: string }
  /** The page of the router is open in a browser. */
  | { readonly type: 'isOpen'; readonly deviceId: string }
  /** The file is open on the command line of the computer, by somebody who may change it. */
  | { readonly type: 'isEditing'; readonly deviceId: string; readonly path: string }
  /** If the device asked for an address again, it would get the one that it has. */
  | { readonly type: 'hasCurrentAddress'; readonly deviceId: string }

/** Something that the player has to do. */
export interface HintStep {
  readonly id: string
  /** It is done as soon as any of these is true. */
  readonly until: readonly Condition[]
}

export interface Scenario {
  readonly id: string
  readonly version: number
  /** Several scenarios may share an office, which changes on its own. */
  readonly officeVersion: number
  readonly startRoomId: string
  readonly rooms: readonly Room[]
  readonly devices: readonly Device[]
  readonly cables: readonly Cable[]
  readonly goals: readonly Goal[]
  /**
   * In the order in which the player should do them. Every goal needs a step that is done by nothing
   * else, so that there is always something to say until the ticket is solved.
   */
  readonly hints: readonly HintStep[]
}

export const createInitialState = (scenario: Scenario): GameState =>
  settleAddresses(
    startOnts(
      switchOffUnpowered({
        rooms: scenario.rooms,
        currentRoomId: scenario.startRoomId,
        // An address comes from a router, whatever the office of the scenario has set.
        devices: scenario.devices.map((device) =>
          device.automatic ? { ...device, network: undefined } : device,
        ),
        cables: scenario.cables,
        terminals: {},
        files: {},
        browsers: {},
        starts: {},
        onts: {},
        warmedUp: {},
        waitingPages: {},
        sentPages: {},
        printedPages: {},
        goals: scenario.goals,
        hints: scenario.hints,
        hintLevels: {},
      }),
    ),
  )
