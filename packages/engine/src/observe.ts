import { findLinkLight, type LinkLight } from './activity.ts'
import type {
  Cable,
  CableEnd,
  Connector,
  DeviceKind,
  GameState,
  NetworkInfo,
  TerminalEntry,
  ToolKind,
} from './model.ts'
import { describeNetwork } from './network.ts'
import { connectorOf, findPowerLight, hasRocker, isRunning, type PowerLight } from './power.ts'
import { findLamps, isTester } from './tester.ts'
import { findCableAt } from './topology.ts'

export interface VisiblePort {
  readonly id: string
  readonly label: string
  readonly connector: Connector
  /** Link light; null on ports that have none: passive ones, testers and those for power. */
  readonly led: LinkLight | null
  readonly occupied: boolean
}

export interface VisibleDesktop {
  readonly terminal: readonly TerminalEntry[]
  readonly network: NetworkInfo
  /** Differs after every start: whatever was open before is gone. */
  readonly starts: number
}

export interface VisibleDevice {
  readonly id: string
  readonly kind: DeviceKind
  readonly label: string
  readonly ports: readonly VisiblePort[]
  /** Null on devices without a power light. */
  readonly powerLight: PowerLight | null
  readonly powerButton: boolean
  /** The position of the rocker switch, or null on devices without one. */
  readonly rocker: 'on' | 'off' | null
  /** Present only on running computers: what can be seen by using them. */
  readonly desktop?: VisibleDesktop
  /** Cable testers only: the lamps of the wires 1 to 8. */
  readonly lamps?: readonly boolean[]
}

export interface VisibleTool {
  readonly id: string
  readonly kind: ToolKind
  /** Null for a cable, which has no name on it. */
  readonly label: string | null
  /** Null while it is in the bag. */
  readonly roomId: string | null
}

export interface VisibleCable {
  readonly id: string
  readonly kind: Exclude<Cable['kind'], 'fixed'>
  /** Present only on a cable that the player carries around. */
  readonly spare?: true
  readonly ends: readonly [CableEnd, CableEnd]
}

/** What the player can perceive from the current room. This is all the UI ever receives. */
export interface VisibleState {
  readonly rooms: readonly { readonly id: string }[]
  readonly currentRoomId: string
  readonly devices: readonly VisibleDevice[]
  readonly cables: readonly VisibleCable[]
  /** What the player carries around. Those in the current room are among the devices and cables as well. */
  readonly tools: readonly VisibleTool[]
}

/** Every field is copied by name, so a new field in the model stays hidden until it is added here. */
export const observe = (state: GameState): VisibleState => ({
  rooms: state.rooms.map(({ id }) => ({ id })),
  currentRoomId: state.currentRoomId,
  devices: state.devices
    .filter((device) => device.roomId === state.currentRoomId)
    .map((device) => ({
      id: device.id,
      kind: device.kind,
      label: device.label,
      ports: device.ports
        .filter((port) => !port.concealed)
        .map((port) => {
          const ref = { deviceId: device.id, portId: port.id }
          const connector = connectorOf(port)
          const hasLed = connector === 'rj45' && port.through === undefined && !isTester(device)
          return {
            id: port.id,
            label: port.label,
            connector,
            led: hasLed ? findLinkLight(state, ref) : null,
            occupied: findCableAt(state, ref) !== undefined,
          }
        }),
      powerLight: findPowerLight(state, device),
      powerButton: device.on !== undefined && !hasRocker(device),
      rocker: hasRocker(device) ? (device.on ? 'on' : 'off') : null,
      ...(device.kind === 'workstation' && isRunning(state, device)
        ? {
            desktop: {
              terminal: state.terminals[device.id] ?? [],
              network: describeNetwork(state, device),
              starts: state.starts[device.id] ?? 0,
            },
          }
        : {}),
      ...(isTester(device) ? { lamps: findLamps(state, device) } : {}),
    })),
  cables: state.cables.flatMap(({ id, kind, roomId, ends, spare }) =>
    kind !== 'fixed' && roomId === state.currentRoomId
      ? [{ id, kind, ends, ...(spare ? { spare } : {}) }]
      : [],
  ),
  tools: [
    ...state.devices
      .filter(isTester)
      .map(({ id, kind, label, roomId }) => ({ id, kind, label, roomId: roomId ?? null })),
    ...state.cables
      .filter((cable) => cable.spare)
      .map(({ id, roomId }) => ({
        id,
        kind: 'patchCable' as const,
        label: null,
        roomId: roomId ?? null,
      })),
  ],
})
