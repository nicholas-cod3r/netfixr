import { parseIp } from './address.ts'
import type { Device, GameState, PortRef } from './model.ts'
import { findLink, findSegment } from './segment.ts'
import { findDevice } from './topology.ts'

/** Link light of a port: dark, or blinking according to the traffic on the line. */
export type LinkLight = 'off' | 'idle' | 'light' | 'busy'

const findGateway = (state: GameState, device: Device): Device | undefined => {
  const address = device.network?.gateway === undefined ? null : parseIp(device.network.gateway)

  if (address === null) {
    return undefined
  }

  return findSegment(state, device).find(
    ({ network }) => network !== undefined && parseIp(network.ip) === address,
  )
}

/**
 * Simplification: every computer that reaches its gateway talks to it all the time, and nobody else
 * talks at all. A line carries the traffic of the computers that it separates from their gateway.
 */
export const findLinkLight = (state: GameState, port: PortRef): LinkLight => {
  const owner = findDevice(state, port.deviceId)

  if (!owner || findLink(state, port) === null) {
    return 'off'
  }

  const nearSide = new Set([owner, ...findSegment(state, owner, port)])

  const talking = state.devices.filter((device) => {
    if (device.kind !== 'workstation') {
      return false
    }

    const gateway = findGateway(state, device)
    return gateway !== undefined && nearSide.has(device) !== nearSide.has(gateway)
  })

  if (talking.length === 0) {
    return 'idle'
  }

  return talking.length === 1 ? 'light' : 'busy'
}
