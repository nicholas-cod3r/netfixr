import { classifyAddress, formatMask, parseIp, sameSubnet } from './address.ts'
import type { Device, GameState, NetworkConfig, NetworkInfo, PingOutcome } from './model.ts'
import { findLink, findSegment } from './segment.ts'

type Host = Device & { readonly network: NetworkConfig }

const hasLink = (state: GameState, device: Device): boolean =>
  device.ports.some((port) => findLink(state, { deviceId: device.id, portId: port.id }) !== null)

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
const hasConflict = (state: GameState, device: Device): boolean => {
  const address = device.network ? parseIp(device.network.ip) : null
  return address !== null && findHolders(state, device, address).length > 0
}

/**
 * What the sending machine experiences. It deliberately does not say why something failed: finding
 * that out is the player's job.
 *
 * Simplification: an answer comes back only when the sender's address belongs to the subnet of the
 * device that answers or forwards. No device takes a detour through its own gateway.
 */
export const ping = (state: GameState, source: Device, target: number): PingOutcome => {
  const addressClass = classifyAddress(target)

  if (addressClass === 'loopback') {
    return 'reply'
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
    return 'transmitFailed'
  }

  if (target === ownIp) {
    return 'reply'
  }

  const isLocal = sameSubnet(ownIp, target, network.prefix)
  const next = isLocal ? target : parseIp(network.gateway ?? '')

  if (next === null) {
    return 'transmitFailed'
  }

  const neighbour = sameSubnet(ownIp, next, network.prefix)
    ? findNeighbour(state, source, next)
    : undefined

  if (!neighbour) {
    return 'hostUnreachable'
  }

  if (!sameSubnet(next, ownIp, neighbour.network.prefix)) {
    return 'timedOut'
  }

  return isLocal || (neighbour.internetUplink === true && addressClass === 'public')
    ? 'reply'
    : 'timedOut'
}

/** The gateway of a device, provided that they can talk to each other. */
export const findGateway = (state: GameState, device: Device): Device | undefined => {
  const address = parseIp(device.network?.gateway ?? '')

  return address !== null && ping(state, device, address) === 'reply'
    ? findNeighbour(state, device, address)
    : undefined
}

/** Asked by the computers to find out whether they have an internet connection. */
const PROBE_ADDRESS = parseIp('1.1.1.1') as number

const findStatus = (state: GameState, device: Device): NetworkInfo['status'] => {
  if (!hasLink(state, device)) {
    return 'disconnected'
  }

  if (hasConflict(state, device)) {
    return 'conflict'
  }

  return ping(state, device, PROBE_ADDRESS) === 'reply' ? 'connected' : 'noInternet'
}

export const describeNetwork = (state: GameState, device: Device): NetworkInfo => {
  const { network } = device
  return {
    ip: network?.ip ?? '',
    mask: network ? formatMask(network.prefix) : '',
    gateway: network?.gateway ?? '',
    status: findStatus(state, device),
  }
}
