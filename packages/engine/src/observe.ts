import { findLinkLight, type LinkLight } from './activity.ts'
import type { Cable, CableEnd, Connector, DeviceKind, GameState, TerminalEntry } from './model.ts'
import { connectorOf, findPowerLight, hasRocker, isRunning, type PowerLight } from './power.ts'
import { findCableAt } from './topology.ts'

export interface VisiblePort {
  readonly id: string
  readonly label: string
  readonly connector: Connector
  /** Link light; null on ports that have none: passive ones and those for power. */
  readonly led: LinkLight | null
  readonly occupied: boolean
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
  /** Present only on running devices that have a terminal. */
  readonly terminal?: readonly TerminalEntry[]
}

export interface VisibleCable {
  readonly id: string
  readonly kind: Exclude<Cable['kind'], 'fixed'>
  readonly ends: readonly [CableEnd, CableEnd]
}

/** What the player can perceive from the current room. This is all the UI ever receives. */
export interface VisibleState {
  readonly rooms: readonly { readonly id: string }[]
  readonly currentRoomId: string
  readonly devices: readonly VisibleDevice[]
  readonly cables: readonly VisibleCable[]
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
          const hasLed = connector === 'rj45' && port.through === undefined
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
        ? { terminal: state.terminals[device.id] ?? [] }
        : {}),
    })),
  cables: state.cables.flatMap(({ id, kind, roomId, ends }) =>
    kind !== 'fixed' && roomId === state.currentRoomId ? [{ id, kind, ends }] : [],
  ),
})
