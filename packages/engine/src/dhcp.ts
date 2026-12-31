import { formatIp, parseIp } from './address.ts'
import { RESOLV_CONF } from './files.ts'
import { macOf } from './mac.ts'
import type { Device, GameState, NetworkConfig, Router } from './model.ts'
import { hasLink } from './network.ts'
import { withoutKeys } from './power.ts'
import { findSegment } from './segment.ts'
import { findDevice, withDevice } from './topology.ts'

const isServer = (device: Device): device is Router =>
  device.router?.dhcp.enabled === true && device.network !== undefined

/**
 * A device that was here before gets the same address again. Like most routers, this one first makes
 * sure that nobody uses the address, so it does not collide with the devices set by hand.
 */
const pickAddress = (state: GameState, server: Router, client: Device): string | undefined => {
  const { dhcp, reservations, leases } = server.router
  const own = macOf(client)
  const reserved = reservations.find(({ mac }) => mac === own)

  if (reserved) {
    return reserved.ip
  }

  const taken = new Set([
    server.network.ip,
    ...[...leases, ...reservations].flatMap(({ mac, ip }) => (mac === own ? [] : [ip])),
    ...findSegment(state, server).map(({ network }) => network?.ip),
  ])

  const [first, last] = [parseIp(dhcp.first) as number, parseIp(dhcp.last) as number]
  const before = parseIp(leases.find(({ mac }) => mac === own)?.ip ?? '')

  if (before !== null && before >= first && before <= last && !taken.has(formatIp(before))) {
    return formatIp(before)
  }

  for (let address = first; address <= last; address += 1) {
    if (!taken.has(formatIp(address))) {
      return formatIp(address)
    }
  }

  return undefined
}

const SELF_ASSIGNED = '169.254.'

export const isSelfAssigned = ({ ip }: Pick<NetworkConfig, 'ip'>): boolean =>
  ip.startsWith(SELF_ASSIGNED)

/** What a device makes up for itself when nobody gives it an address. It leads nowhere. */
const assignToSelf = ({ id }: Device): NetworkConfig => {
  const hash = Array.from(id).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 64516, 0)
  return { ip: `${SELF_ASSIGNED}${1 + Math.floor(hash / 254)}.${1 + (hash % 254)}`, prefix: 16 }
}

/** On Linux the DNS servers that come with an address replace what is in their file. */
const forgetDnsFile = (state: GameState, { id }: Device): GameState => {
  const files = state.files[id]

  return files?.[RESOLV_CONF] === undefined
    ? state
    : { ...state, files: { ...state.files, [id]: withoutKeys(files, new Set([RESOLV_CONF])) } }
}

/** Simplification: when there are more servers, the same one is always the fastest to answer. */
const requestAddress = (state: GameState, client: Device): GameState => {
  for (const server of findSegment(state, client).filter(isServer)) {
    const ip = pickAddress(state, server, client)

    if (ip !== undefined) {
      const { network, router } = server
      const { ip: gateway, prefix } = network
      const mac = macOf(client)

      const connected = withDevice(state, client, {
        ...client,
        network: { ip, prefix, gateway, dns: [gateway] },
      })

      return withDevice(forgetDnsFile(connected, client), server, {
        ...server,
        router: {
          ...router,
          leases: [
            ...router.leases.filter((lease) => lease.mac !== mac),
            { mac, name: client.label, ip },
          ],
        },
      })
    }
  }

  return withDevice(state, client, { ...client, network: assignToSelf(client) })
}

const settle = (state: GameState, device: Device): GameState => {
  if (!hasLink(state, device)) {
    return withDevice(state, device, { ...device, network: undefined })
  }

  return device.network ? state : requestAddress(state, device)
}

/**
 * Brings the addresses that are assigned automatically in line with the cables and the power. A device
 * asks for an address when it is connected or started, and then keeps what it has, even if the settings
 * of the router change.
 *
 * Simplification: this is also true for an address that it had to make up. Real devices try again
 * every few minutes, but here no time passes.
 */
export const settleAddresses = (state: GameState): GameState =>
  state.devices
    .filter(({ automatic }) => automatic)
    .reduce((current, { id }) => settle(current, findDevice(current, id) as Device), state)

/** Forgets the address, unless it was set by hand. Settling then asks for a new one. */
export const dropAddress = (state: GameState, device: Device): GameState =>
  device.automatic ? withDevice(state, device, { ...device, network: undefined }) : state
