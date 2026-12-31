import { classifyAddress, formatIp, isHostAddress, parseIp, parseMask } from './address.ts'
import type { NetworkConfig } from './model.ts'
import { fail, ok, type Result } from './result.ts'

/** The settings as the player types them. */
export interface NetworkInput {
  /** A router gives everything. What is typed below does not count then. */
  readonly automatic: boolean
  readonly ip: string
  readonly mask: string
  /** Empty for none. */
  readonly gateway: string
  /** Empty for none, just as the other one. */
  readonly preferredDns: string
  readonly alternateDns: string
}

/**
 * `reservedIp`: with this mask it stands for the network itself or for everybody on it. The last three
 * are about the addresses that a router gives.
 */
export type SettingsError =
  | 'invalidIp'
  | 'invalidMask'
  | 'reservedIp'
  | 'invalidGateway'
  | 'invalidDns'
  | 'invalidRange'
  | 'invalidMac'
  | 'invalidReservation'

/** Returns null for what no computer can have. */
export const readAddress = (text: string): number | null => {
  const address = parseIp(text.trim())

  if (address === null) {
    return null
  }

  return ['private', 'public'].includes(classifyAddress(address)) ? address : null
}

/**
 * Reads settings that are made by hand. Refuses only what no computer would accept. Settings that merely do not fit the network are saved:
 * noticing that is the player's job.
 */
export const readNetworkSettings = (
  input: Omit<NetworkInput, 'automatic'>,
): Result<NetworkConfig, SettingsError> => {
  const ip = readAddress(input.ip)

  if (ip === null) {
    return fail('invalidIp')
  }

  const prefix = parseMask(input.mask.trim())

  if (prefix === null) {
    return fail('invalidMask')
  }

  if (!isHostAddress(ip, prefix)) {
    return fail('reservedIp')
  }

  const hasGateway = input.gateway.trim() !== ''
  const gateway = readAddress(input.gateway)

  if (hasGateway && gateway === null) {
    return fail('invalidGateway')
  }

  const dns: string[] = []

  for (const text of [input.preferredDns, input.alternateDns]) {
    if (text.trim() === '') {
      continue
    }

    const server = readAddress(text)

    if (server === null) {
      return fail('invalidDns')
    }

    dns.push(formatIp(server))
  }

  return ok({
    ip: formatIp(ip),
    prefix,
    ...(gateway === null ? {} : { gateway: formatIp(gateway) }),
    dns,
  })
}
