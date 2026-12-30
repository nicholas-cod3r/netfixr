import type { Device, GameState, PortRef } from './model.ts'
import { connectorOf, isRunning } from './power.ts'
import { isTester } from './tester.ts'
import { findDevice, samePort, traceLine } from './topology.ts'

/**
 * Two of the four pairs are enough for a connection of 100 Mb/s.
 *
 * Simplification: every device falls back to that when the other wires are broken.
 */
const neededWires = [1, 2, 3, 6]

/** The network port at the far end of a sound line, provided that the devices at both ends are running. */
export const findLink = (state: GameState, port: PortRef): PortRef | null => {
  const line = traceLine(state, port)

  const isAlive = ({ deviceId, portId }: PortRef): boolean => {
    const device = findDevice(state, deviceId)

    // Power cables connect devices too, but carry no data.
    const isNetwork = device?.ports.some(
      (item) => item.id === portId && connectorOf(item) === 'rj45',
    )

    return !!device && !!isNetwork && !isTester(device) && isRunning(state, device)
  }

  if (!line || line.brokenWires.some((wire) => neededWires.includes(wire))) {
    return null
  }

  return isAlive(port) && isAlive(line.far) ? line.far : null
}

/**
 * All devices that share a network segment with the given device, itself excluded. The line at
 * `without` is treated as if it were cut.
 */
export const findSegment = (
  state: GameState,
  device: Device,
  without: PortRef | null = null,
): readonly Device[] => {
  const seen = new Set<Device>([device])
  const queue: Device[] = [device]

  for (const current of queue) {
    // Only switches pass frames on; every other device is an endpoint.
    if (current !== device && current.kind !== 'switch') {
      continue
    }

    for (const port of current.ports) {
      const here = { deviceId: current.id, portId: port.id }
      const peer = findLink(state, here)

      if (samePort(here, without) || samePort(peer, without)) {
        continue
      }

      const next = peer && findDevice(state, peer.deviceId)

      if (next && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }

  seen.delete(device)
  return [...seen]
}
