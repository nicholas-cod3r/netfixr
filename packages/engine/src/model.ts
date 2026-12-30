import { switchOffUnpowered } from './power.ts'

/** The complete truth about the simulated office. Never hand this to the UI: see `observe`. */

/** The two halves of a cable tester. */
export type TesterKind = 'testerMain' | 'testerRemote'

/** Carried around by the player. */
export type ToolKind = TesterKind | 'patchCable'

export type DeviceKind =
  | 'workstation'
  | 'wallSocket'
  | 'patchPanel'
  | 'switch'
  | 'router'
  | 'powerOutlet'
  | 'powerStrip'
  | 'ups'
  | TesterKind

/**
 * `schuko` and `c13` are outlets that give electricity, an `inlet` takes it. So does a `captive` one,
 * but its cable is part of the device and cannot be pulled out.
 */
export type Connector = 'rj45' | 'inlet' | 'captive' | 'schuko' | 'c13'

export interface Port {
  readonly id: string
  readonly label: string
  /** RJ45 when left out. */
  readonly connector?: Connector
  /** Passive devices only: the port on the other side that this one is wired through to. */
  readonly through?: string
  /** Terminated in the wall or behind the panel: the player can neither see nor touch it. */
  readonly concealed?: boolean
}

export interface NetworkConfig {
  readonly ip: string
  readonly prefix: number
  readonly gateway?: string
  /** Asked for the addresses of names, in this order. */
  readonly dns?: readonly string[]
}

/** What a computer shows of its network settings. */
export interface NetworkInfo {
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

export interface Device {
  readonly id: string
  readonly kind: DeviceKind
  /** Testers only: left out while they are in the player's bag. */
  readonly roomId?: string
  readonly label: string
  readonly ports: readonly Port[]
  readonly network?: NetworkConfig
  /** Computers only. Windows when left out. */
  readonly system?: OperatingSystem
  /**
   * Routers only: the device forwards to a working internet connection, and answers questions about
   * names.
   */
  readonly internetUplink?: boolean
  /** Devices with a power button or switch only: whether it is on. The others run on their own. */
  readonly on?: boolean
}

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
   * which is what a UPS has.
   */
  readonly kind: 'patch' | 'power' | 'cord' | 'fixed'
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

export interface Terminal {
  readonly entries: readonly TerminalEntry[]
  /** Linux only: where the player is among the files. */
  readonly directory: string
  readonly editor?: Editor
}

export interface GameState {
  readonly rooms: readonly Room[]
  readonly currentRoomId: string
  readonly devices: readonly Device[]
  readonly cables: readonly Cable[]
  readonly terminals: Readonly<Record<string, Terminal>>
  /** Linux computers only: the text of the files that the player has saved, by device and path. */
  readonly files: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** How many times each device has been started since the beginning of the game. */
  readonly starts: Readonly<Record<string, number>>
}

export interface Goal {
  readonly type: 'canReach'
  readonly deviceId: string
  /** An address or a name. */
  readonly target: string
}

export interface Scenario {
  readonly id: string
  readonly version: number
  readonly startRoomId: string
  readonly rooms: readonly Room[]
  readonly devices: readonly Device[]
  readonly cables: readonly Cable[]
  readonly goals: readonly Goal[]
}

export const createInitialState = (scenario: Scenario): GameState =>
  switchOffUnpowered({
    rooms: scenario.rooms,
    currentRoomId: scenario.startRoomId,
    devices: scenario.devices,
    cables: scenario.cables,
    terminals: {},
    files: {},
    starts: {},
  })
