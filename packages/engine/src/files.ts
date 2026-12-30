import { parseIp } from './address.ts'
import type { Device, GameState } from './model.ts'

/** The files of the Linux computers. There are only those that the tickets need. */

export const USER = 'user'
export const HOME = `/home/${USER}`
export const RESOLV_CONF = '/etc/resolv.conf'

const directories = ['/', '/etc', '/home', HOME]

export const hostnameOf = (device: Device): string => device.label.toLowerCase()

/** As they were before the player has saved anything. */
const originalFiles = (device: Device): Readonly<Record<string, string>> => ({
  '/etc/hostname': `${hostnameOf(device)}\n`,
  [RESOLV_CONF]: [
    '# The DNS servers that this computer asks for the addresses of names',
    ...(device.network?.dns ?? []).map((ip) => `nameserver ${ip}`),
    '',
  ].join('\n'),
})

const filesOf = (state: GameState, device: Device): ReadonlyMap<string, string> =>
  new Map(Object.entries({ ...originalFiles(device), ...state.files[device.id] }))

export const isDirectory = (path: string): boolean => directories.includes(path)

export const readFile = (state: GameState, device: Device, path: string): string | undefined =>
  filesOf(state, device).get(path)

export const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/'

export const listDirectory = (
  state: GameState,
  device: Device,
  directory: string,
): readonly string[] =>
  [...directories, ...filesOf(state, device).keys()]
    .filter((path) => path !== '/' && parentOf(path) === directory)
    .map((path) => path.slice(path.lastIndexOf('/') + 1))
    .sort()

/** Everything there is on the computer. Directories end with a slash. */
export const listPaths = (state: GameState, device: Device): readonly string[] =>
  [...directories.map((path) => path.replace(/\/?$/, '/')), ...filesOf(state, device).keys()].sort()

/** Turns what the player has typed into a path from the root. */
export const findPath = (directory: string, typed: string): string => {
  const path = typed.replace(/^~(?=\/|$)/, HOME)
  const parts: string[] = []

  for (const part of (path.startsWith('/') ? path : `${directory}/${path}`).split('/')) {
    if (part === '..') {
      parts.pop()
    } else if (part !== '' && part !== '.') {
      parts.push(part)
    }
  }

  return `/${parts.join('/')}`
}

/** Everybody may read everything, but outside of their home only the administrator may write. */
export const canWrite = (path: string, asRoot: boolean): boolean =>
  asRoot || path.startsWith(`${HOME}/`)

/** Like a real one, it takes three servers at most and ignores the lines that it does not understand. */
export const readDnsServers = (text: string): readonly string[] =>
  text
    .split('\n')
    .map((line) => /^nameserver[ \t]+(\S+)/.exec(line)?.[1])
    .filter((ip): ip is string => ip !== undefined && parseIp(ip) !== null)
    .slice(0, 3)
