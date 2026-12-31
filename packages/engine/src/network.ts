import { classifyAddress, parseIp, sameSubnet } from './address.ts'
import type { Device, GameState, NetworkConfig, PingOutcome } from './model.ts'
import { findInternetLine, findLink, findSegment } from './segment.ts'

type Host = Device & { readonly network: NetworkConfig }

export const hasLink = (state: GameState, device: Device): boolean =>
  device.ports.some((port) => findLink(state, { deviceId: device.id, portId: port.id }) !== null)

/** Whether the device is a router with a working internet connection. */
export const isOnline = (state: GameState, device: Device): boolean =>
  device.ports.some((port) => findInternetLine(state, { deviceId: device.id, portId: port.id }))

/** The other devices on the same segment that have this address. */
const findHolders = (state: GameState, device: Device, address: number): readonly Host[] =>
  findSegment(state, device).filter(
    (other): other is Host => other.network !== undefined && parseIp(other.network.ip) === address,
  )

/** Simplification: when two devices have the same address, neither of them can be reached. */
const findNeighbour = (state: GameState, device: Device, address: number): Host | undefined => {
  const holders = findHolders(state, device, address)
  return holders.length === 1 ? holders[0] : undefined
}

/** Simplification: when two devices have the same address, neither of them can use it. */
export const hasConflict = (state: GameState, device: Device): boolean => {
  const address = device.network ? parseIp(device.network.ip) : null
  return address !== null && findHolders(state, device, address).length > 0
}

export interface Reached {
  readonly outcome: PingOutcome
  /** The device of the office that has answered. Left out when it is somebody on the internet. */
  readonly host?: Device
}

/**
 * What the sending machine experiences. It deliberately does not say why something failed: finding
 * that out is the player's job.
 *
 * Simplification: an answer comes back only when the sender's address belongs to the subnet of the
 * device that answers or forwards. No device takes a detour through its own gateway. The router puts its
 * own address in place of the sender's (NAT), so the internet can answer to any of them.
 */
export const reach = (state: GameState, source: Device, target: number): Reached => {
  const addressClass = classifyAddress(target)

  if (addressClass === 'loopback') {
    return { outcome: 'reply', host: source }
  }

  const { network } = source
  const ownIp = network ? parseIp(network.ip) : null

  if (
    !network ||
    ownIp === null ||
    addressClass === 'unusable' ||
    !hasLink(state, source) ||
    hasConflict(state, source)
  ) {
    return { outcome: 'transmitFailed' }
  }

  if (target === ownIp) {
    return { outcome: 'reply', host: source }
  }

  const isLocal = sameSubnet(ownIp, target, network.prefix)
  const next = isLocal ? target : parseIp(network.gateway ?? '')

  if (next === null) {
    return { outcome: 'transmitFailed' }
  }

  const neighbour = sameSubnet(ownIp, next, network.prefix)
    ? findNeighbour(state, source, next)
    : undefined

  if (!neighbour) {
    return { outcome: 'hostUnreachable' }
  }

  if (!sameSubnet(next, ownIp, neighbour.network.prefix)) {
    return { outcome: 'timedOut' }
  }

  if (isLocal) {
    return { outcome: 'reply', host: neighbour }
  }

  const isForwarded = addressClass === 'public' && isOnline(state, neighbour)
  return { outcome: isForwarded ? 'reply' : 'timedOut' }
}

export const ping = (state: GameState, source: Device, target: number): PingOutcome =>
  reach(state, source, target).outcome

/** The gateway of a device, provided that they can talk to each other. */
export const findGateway = (state: GameState, device: Device): Device | undefined => {
  const address = parseIp(device.network?.gateway ?? '')

  return address === null ? undefined : reach(state, device, address).host
}
