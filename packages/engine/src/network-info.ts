import { formatMask } from './address.ts'
import { macOf } from './mac.ts'
import type { Device, GameState, NetworkInfo } from './model.ts'
import { resolve } from './names.ts'
import { hasConflict, hasLink, ping } from './network.ts'

/** Looked up and contacted by the computers to find out whether they have an internet connection. */
const PROBE = 'www.example.com'

export const canReach = (state: GameState, device: Device, host: string): boolean => {
  const target = resolve(state, device, host)
  return target.type === 'found' && ping(state, device, target.address) === 'reply'
}

const findStatus = (state: GameState, device: Device): NetworkInfo['status'] => {
  if (!hasLink(state, device)) {
    return 'disconnected'
  }

  if (hasConflict(state, device)) {
    return 'conflict'
  }

  return canReach(state, device, PROBE) ? 'connected' : 'noInternet'
}

export const describeNetwork = (state: GameState, device: Device): NetworkInfo => {
  const { network } = device
  return {
    mac: macOf(device),
    automatic: device.automatic === true,
    ip: network?.ip ?? '',
    mask: network ? formatMask(network.prefix) : '',
    gateway: network?.gateway ?? '',
    dns: network?.dns ?? [],
    status: findStatus(state, device),
  }
}
