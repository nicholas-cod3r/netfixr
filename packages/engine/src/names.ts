import { parseIp } from './address.ts'
import type { Device, GameState } from './model.ts'
import { isOnline, reach } from './network.ts'

/** `noAnswer`: no DNS server could be asked. `notFound`: one has answered that there is no such name. */
export type Lookup =
  | { readonly type: 'found'; readonly address: number }
  | { readonly type: 'notFound' }
  | { readonly type: 'noAnswer' }

/** The well-known DNS servers on the internet. */
const publicServers = new Set(
  ['1.1.1.1', '1.0.0.1', '8.8.8.8', '8.8.4.4', '9.9.9.9'].map((ip) => parseIp(ip)),
)

/** Names with these endings are never found on the internet. */
const localEndings = new Set(['home', 'internal', 'invalid', 'lan', 'local', 'localhost'])

const NAME = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/

/** All of them are reserved for examples and belong to nobody. */
const EXAMPLE_NETWORK = parseIp('203.0.113.0') as number

/**
 * Simplification: every well-formed name exists on the internet. Otherwise a player who tries a real
 * website that the game does not know would be led to a wrong conclusion.
 */
const findInternetHost = (name: string): number | null => {
  const wanted = name.toLowerCase().replace(/\.$/, '')

  if (!NAME.test(wanted) || localEndings.has(wanted.slice(wanted.lastIndexOf('.') + 1))) {
    return null
  }

  const hash = Array.from(wanted).reduce(
    (sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 254,
    0,
  )

  return EXAMPLE_NETWORK + 1 + hash
}

/** The router of the office passes questions on to the internet, just as a home router does. */
export const askServer = (
  state: GameState,
  source: Device,
  server: number,
  name: string,
): Lookup => {
  const { outcome, host } = reach(state, source, server)
  const isServer = host ? isOnline(state, host) : publicServers.has(server)

  if (outcome !== 'reply' || !isServer) {
    return { type: 'noAnswer' }
  }

  const address = findInternetHost(name)
  return address === null ? { type: 'notFound' } : { type: 'found', address }
}

/** Finds the address that belongs to a name. An address stands for itself. */
export const resolve = (state: GameState, source: Device, host: string): Lookup => {
  const address = host.toLowerCase() === 'localhost' ? parseIp('127.0.0.1') : parseIp(host)

  if (address !== null) {
    return { type: 'found', address }
  }

  for (const server of source.network?.dns ?? []) {
    const answer = askServer(state, source, parseIp(server) as number, host)

    if (answer.type !== 'noAnswer') {
      return answer
    }
  }

  return { type: 'noAnswer' }
}
