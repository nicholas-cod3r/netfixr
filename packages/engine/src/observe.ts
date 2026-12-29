import { findLinkLight, type LinkLight } from './activity.ts'
import type { CableEnd, DeviceKind, GameState, TerminalEntry } from './model.ts'
import { findCableAt } from './topology.ts'

export interface VisiblePort {
  readonly id: string
  readonly label: string
  /** Link light; null on passive ports, which have none. */
  readonly led: LinkLight | null
  readonly occupied: boolean
}

export interface VisibleDevice {
  readonly id: string
  readonly kind: DeviceKind
  readonly label: string
  readonly ports: readonly VisiblePort[]
  /** Present only on devices that have a terminal. */
  readonly terminal?: readonly TerminalEntry[]
}

export interface VisibleCable {
  readonly id: string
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
          return {
            id: port.id,
            label: port.label,
            led: port.through !== undefined ? null : findLinkLight(state, ref),
            occupied: findCableAt(state, ref) !== undefined,
          }
        }),
      ...(device.kind === 'workstation' ? { terminal: state.terminals[device.id] ?? [] } : {}),
    })),
  cables: state.cables
    .filter((cable) => cable.kind === 'patch' && cable.roomId === state.currentRoomId)
    .map(({ id, ends }) => ({ id, ends })),
})
