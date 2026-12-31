import { formatIp, formatMask, isHostAddress, parseIp, sameSubnet } from './address.ts'
import { parseMac } from './mac.ts'
import type { GameState, Lease, Reservation, Router, RouterSettings } from './model.ts'
import { readNetworkSettings, type SettingsError } from './network-settings.ts'
import { isOnline } from './network.ts'
import { fail, ok, type Result } from './result.ts'

/** The settings of a router as the player types them. */
export interface RouterInput {
  readonly ip: string
  readonly mask: string
  readonly dhcp: boolean
  /** The addresses that the router may give, from the first one to the last. */
  readonly first: string
  readonly last: string
  /** Lines that are left empty do not count. */
  readonly reservations: readonly Reservation[]
}

/** What a router shows on its own page. */
export interface RouterInfo {
  readonly online: boolean
  /** The only address of the office that can be seen from the internet. Empty while there is none. */
  readonly internetIp: string
  readonly ip: string
  readonly mask: string
  readonly dhcp: RouterSettings['dhcp']
  /** In the order of the addresses. */
  readonly leases: readonly Lease[]
  readonly reservations: readonly Reservation[]
}

export const describeRouter = (state: GameState, router: Router): RouterInfo => {
  const { internetIp, dhcp, reservations, leases } = router.router
  const online = isOnline(state, router)

  return {
    online,
    internetIp: online ? internetIp : '',
    ip: router.network.ip,
    mask: formatMask(router.network.prefix),
    dhcp,
    leases: [...leases].sort((a, b) => (parseIp(a.ip) as number) - (parseIp(b.ip) as number)),
    reservations,
  }
}

/** Unlike a computer, a router refuses to give addresses that could not work on its own network. */
export const readRouterSettings = (
  input: RouterInput,
  current: RouterSettings,
): Result<Pick<Router, 'network' | 'router'>, SettingsError> => {
  const lan = readNetworkSettings({ ...input, gateway: '', preferredDns: '', alternateDns: '' })

  if (!lan.ok) {
    return lan
  }

  const { ip, prefix } = lan.value

  if (!input.dhcp) {
    return ok({
      network: { ip, prefix },
      router: { ...current, dhcp: { ...current.dhcp, enabled: false } },
    })
  }

  const readLocal = (text: string): number | null => {
    const address = parseIp(text.trim())

    return address !== null &&
      sameSubnet(address, parseIp(ip) as number, prefix) &&
      isHostAddress(address, prefix)
      ? address
      : null
  }

  const [first, last] = [readLocal(input.first), readLocal(input.last)]

  if (first === null || last === null || first > last) {
    return fail('invalidRange')
  }

  const reservations: Reservation[] = []

  for (const typed of input.reservations) {
    if (typed.mac.trim() === '' && typed.ip.trim() === '') {
      continue
    }

    const [mac, address] = [parseMac(typed.mac), readLocal(typed.ip)]

    if (mac === null || reservations.some((other) => other.mac === mac)) {
      return fail('invalidMac')
    }

    const reserved = address === null ? ip : formatIp(address)

    if (reserved === ip || reservations.some((other) => other.ip === reserved)) {
      return fail('invalidReservation')
    }

    reservations.push({ mac, ip: reserved })
  }

  return ok({
    network: { ip, prefix },
    router: {
      ...current,
      dhcp: { enabled: true, first: formatIp(first), last: formatIp(last) },
      reservations,
    },
  })
}
