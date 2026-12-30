import type { Cable, Device, GameState, PortRef } from './model.ts'

export const samePort = (a: PortRef | null, b: PortRef | null): boolean =>
  a !== null && b !== null && a.deviceId === b.deviceId && a.portId === b.portId

export const findDevice = (state: GameState, deviceId: string): Device | undefined =>
  state.devices.find((device) => device.id === deviceId)

export const findCableAt = (state: GameState, port: PortRef): Cable | undefined =>
  state.cables.find((cable) => cable.ends.some((end) => samePort(end, port)))

/**
 * Follows the wire from an active port, through sockets and patch panels, to the active port at the
 * far end. Every port has at most one cable and one internal connection, so the walk cannot loop.
 */
export const findPeer = (state: GameState, start: PortRef): PortRef | null => {
  let current = start

  for (;;) {
    const cable = findCableAt(state, current)

    if (!cable) {
      return null
    }

    const far = samePort(cable.ends[0], current) ? cable.ends[1] : cable.ends[0]

    if (!far) {
      return null
    }

    const through = findDevice(state, far.deviceId)?.ports.find(
      (port) => port.id === far.portId,
    )?.through

    if (through === undefined) {
      return far
    }

    current = { deviceId: far.deviceId, portId: through }
  }
}
