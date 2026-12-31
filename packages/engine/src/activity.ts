import { isComputer } from './computer.ts'
import type { GameState, PortRef } from './model.ts'
import { findGateway } from './network.ts'
import { findInternetLine, findLink, findSegment } from './segment.ts'
import { findDevice } from './topology.ts'

/** Link light of a port: dark, or blinking according to the traffic on the line. */
export type LinkLight = 'off' | 'idle' | 'light' | 'busy'

/**
 * Simplification: every computer that reaches its gateway talks to it all the time, and nobody else
 * talks at all. A line carries the traffic of the computers that it separates from their gateway, and
 * the one to the internet that of everybody behind the router.
 */
export const findLinkLight = (state: GameState, port: PortRef): LinkLight => {
  const owner = findDevice(state, port.deviceId)

  if (!owner || findLink(state, port) === null) {
    return 'off'
  }

  const nearSide = new Set([owner, ...findSegment(state, owner, port)])

  const router = findInternetLine(state, port)

  const talking = state.devices.filter((device) => {
    if (!isComputer(device)) {
      return false
    }

    const gateway = findGateway(state, device)

    if (!gateway || router) {
      return gateway !== undefined && gateway === router
    }

    return nearSide.has(device) !== nearSide.has(gateway)
  })

  if (talking.length === 0) {
    return 'idle'
  }

  return talking.length === 1 ? 'light' : 'busy'
}
