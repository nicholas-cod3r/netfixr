import { classifyAddress, parseIp, sameSubnet } from './address.ts'
import type { Device, GameState, PingOutcome } from './model.ts'
import { findPeer, findSegment } from './topology.ts'

const hasLink = (state: GameState, device: Device): boolean =>
  device.ports.some((port) => findPeer(state, { deviceId: device.id, portId: port.id }) !== null)

/**
 * What the sending machine experiences. It deliberately does not say why something failed: finding
 * that out is the player's job.
 *
 * Simplification: only the sender's configuration is examined, not the way back from the target.
 */
export const ping = (state: GameState, source: Device, target: number): PingOutcome => {
  const addressClass = classifyAddress(target)

  if (addressClass === 'loopback') {
    return 'reply'
  }

  const { network } = source
  const ownIp = network ? parseIp(network.ip) : null

  if (!network || ownIp === null || addressClass === 'unusable' || !hasLink(state, source)) {
    return 'transmitFailed'
  }

  if (target === ownIp) {
    return 'reply'
  }

  const segment = findSegment(state, source)

  const onSegment = (address: number): Device | undefined =>
    segment.find((device) => device.network !== undefined && parseIp(device.network.ip) === address)

  if (sameSubnet(ownIp, target, network.prefix)) {
    return onSegment(target) ? 'reply' : 'hostUnreachable'
  }

  const gatewayIp = network.gateway === undefined ? null : parseIp(network.gateway)

  if (gatewayIp === null) {
    return 'transmitFailed'
  }

  const gateway = onSegment(gatewayIp)

  if (!gateway) {
    return 'hostUnreachable'
  }

  return gateway.internetUplink === true && addressClass === 'public' ? 'reply' : 'timedOut'
}
