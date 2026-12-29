/** The complete truth about the simulated office. Never hand this to the UI: see `observe`. */

export type DeviceKind = 'workstation' | 'wallSocket' | 'patchPanel' | 'switch' | 'router'

export interface Port {
  readonly id: string
  readonly label: string
  /** Passive devices only: the port on the other side that this one is wired through to. */
  readonly through?: string
  /** Terminated in the wall or behind the panel: the player can neither see nor touch it. */
  readonly concealed?: boolean
}

export interface NetworkConfig {
  readonly ip: string
  readonly prefix: number
  readonly gateway?: string
}

export interface Device {
  readonly id: string
  readonly kind: DeviceKind
  readonly roomId: string
  readonly label: string
  readonly ports: readonly Port[]
  readonly network?: NetworkConfig
  /** Routers only: the device forwards to a working internet connection. */
  readonly internetUplink?: boolean
}

export interface PortRef {
  readonly deviceId: string
  readonly portId: string
}

export type CableEnd = PortRef | null

export interface Cable {
  readonly id: string
  /** `patch` cables can be moved by the player, `fixed` ones run inside the walls. */
  readonly kind: 'patch' | 'fixed'
  /** Patch cables only: where the cable, including a loose end, can be found. */
  readonly roomId?: string
  readonly ends: readonly [CableEnd, CableEnd]
}

export interface Room {
  readonly id: string
}

export type PingOutcome = 'reply' | 'timedOut' | 'hostUnreachable' | 'transmitFailed'

export type TerminalResult =
  | {
      readonly type: 'ping'
      readonly source: string | null
      readonly target: string
      readonly outcome: PingOutcome
    }
  | { readonly type: 'unknownHost'; readonly host: string }
  | { readonly type: 'usage'; readonly command: 'ping' }
  | { readonly type: 'help' }
  | { readonly type: 'unknownCommand'; readonly name: string }

export interface TerminalEntry {
  readonly input: string
  readonly result: TerminalResult
}

export interface GameState {
  readonly rooms: readonly Room[]
  readonly currentRoomId: string
  readonly devices: readonly Device[]
  readonly cables: readonly Cable[]
  readonly terminals: Readonly<Record<string, readonly TerminalEntry[]>>
}

export interface Goal {
  readonly type: 'canReach'
  readonly deviceId: string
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

export const createInitialState = (scenario: Scenario): GameState => ({
  rooms: scenario.rooms,
  currentRoomId: scenario.startRoomId,
  devices: scenario.devices,
  cables: scenario.cables,
  terminals: {},
})
