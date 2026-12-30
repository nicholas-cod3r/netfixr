import { classifyAddress, formatIp, isHostAddress, parseIp, parseMask } from './address.ts'
import type { NetworkConfig } from './model.ts'
import { fail, ok, type Result } from './result.ts'

/** The settings as the player types them. */
export interface NetworkInput {
  readonly ip: string
  readonly mask: string
  /** Empty for none. */
  readonly gateway: string
}

/** `reservedIp`: with this mask it stands for the network itself or for everybody on it. */
export type SettingsError = 'invalidIp' | 'invalidMask' | 'reservedIp' | 'invalidGateway'

const readAddress = (text: string): number | null => {
  const address = parseIp(text.trim())

  if (address === null) {
    return null
  }

  return ['private', 'public'].includes(classifyAddress(address)) ? address : null
}

/**
 * Refuses only what no computer would accept. Settings that merely do not fit the network are saved:
 * noticing that is the player's job.
 */
export const readNetworkSettings = (input: NetworkInput): Result<NetworkConfig, SettingsError> => {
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

  if (input.gateway.trim() === '') {
    return ok({ ip: formatIp(ip), prefix })
  }

  const gateway = readAddress(input.gateway)

  return gateway === null
    ? fail('invalidGateway')
    : ok({ ip: formatIp(ip), prefix, gateway: formatIp(gateway) })
}
