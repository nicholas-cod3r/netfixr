import type { Device, GameState, NetworkInfo, Router } from './model.ts'
import { resolve } from './names.ts'
import { describeNetwork } from './network-info.ts'
import { hasLink, reach } from './network.ts'
import { describeRouter, type RouterInfo } from './router-settings.ts'

export type PageError =
  'offline' | 'noNameServer' | 'unknownName' | 'timedOut' | 'unreachable' | 'refused'

export type Page =
  /** Somewhere on the internet. The game does not know what is on it. */
  | { readonly type: 'website'; readonly host: string }
  | { readonly type: 'router'; readonly label: string; readonly settings: RouterInfo }
  | { readonly type: 'printer'; readonly label: string; readonly network: NetworkInfo }
  | { readonly type: 'error'; readonly host: string; readonly reason: PageError }

export interface VisibleBrowser {
  readonly address: string
  readonly page: Page
}

const hostOf = (address: string): string =>
  address
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/:?#].*$/, '')

export const isRouter = (device: Device): device is Router =>
  device.router !== undefined && device.network !== undefined

const failures = {
  hostUnreachable: 'unreachable',
  timedOut: 'timedOut',
  transmitFailed: 'offline',
} as const

/** Simplification: what a page shows is always up to date, as if it was being reloaded all the time. */
const openPage = (state: GameState, device: Device, address: string): Page => {
  const host = hostOf(address)
  const fail = (reason: PageError): Page => ({ type: 'error', host, reason })

  if (!hasLink(state, device)) {
    return fail('offline')
  }

  const target = resolve(state, device, host)

  if (target.type !== 'found') {
    return fail(target.type === 'notFound' ? 'unknownName' : 'noNameServer')
  }

  const { outcome, host: found } = reach(state, device, target.address)

  if (outcome !== 'reply') {
    return fail(failures[outcome])
  }

  if (!found) {
    return { type: 'website', host }
  }

  if (isRouter(found)) {
    return { type: 'router', label: found.label, settings: describeRouter(state, found) }
  }

  return found.kind === 'printer'
    ? { type: 'printer', label: found.label, network: describeNetwork(state, found) }
    : fail('refused')
}

/** What the browser of a computer shows, or undefined when nothing has been opened yet. */
export const observeBrowser = (state: GameState, device: Device): VisibleBrowser | undefined => {
  const address = state.browsers[device.id]
  return address === undefined ? undefined : { address, page: openPage(state, device, address) }
}

/** The page of a router that has been opened on the router itself, without a computer. Helps testing. */
export const observeRouterPage = (state: GameState, device: Device): RouterInfo | undefined =>
  isRouter(device) && state.browsers[device.id] !== undefined
    ? describeRouter(state, device)
    : undefined

/** The router whose page is open in the browser of a computer, or on the router itself. */
export const findOpenRouter = (state: GameState, device: Device): Router | undefined => {
  if (isRouter(device)) {
    return state.browsers[device.id] === undefined ? undefined : device
  }

  const target = resolve(state, device, hostOf(state.browsers[device.id] ?? ''))

  const host = target.type === 'found' ? reach(state, device, target.address).host : undefined
  return host && isRouter(host) ? host : undefined
}
