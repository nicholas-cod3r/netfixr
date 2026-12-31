import { describe, expect, it } from 'vitest'
import { observeBrowser } from './browser.ts'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState, type Scenario } from './model.ts'
import {
  at,
  office,
  patch,
  poweredOffice,
  printer,
  withCables,
  withDevice,
} from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const deviceId = 'pc-a'
const browse = (address: string): Command => ({ type: 'browse', deviceId, address })

const open = (address: string, scenario: Scenario = office): GameState => {
  const result = apply(createInitialState(scenario), browse(address))

  if (!result.ok) {
    throw new Error(result.error)
  }

  return result.value
}

const show = (state: GameState) => observeBrowser(state, findDevice(state, deviceId)!)
const pageOf = (address: string, scenario?: Scenario) => show(open(address, scenario))?.page

const withPrinter = withCables(
  { ...office, devices: [...office.devices, printer] },
  patch('c-spare', 'rack', at('printer', 'lan'), at('switch', '4')),
)

const settings = {
  online: true,
  internetIp: '198.51.100.24',
  ip: '192.168.1.1',
  mask: '255.255.255.0',
  dhcp: { enabled: false, first: '192.168.1.100', last: '192.168.1.102' },
  leases: [],
  reservations: [],
}

const offline = withCables(office, patch('c-wan', 'rack', at('router', 'wan'), null))

describe('the browser', () => {
  it('shows nothing until something is opened', () =>
    expect(show(createInitialState(office))).toBeUndefined())

  it.each(['www.example.com', 'http://www.example.com/', ' HTTPS://WWW.Example.com:443/a?b#c '])(
    'opens a website: "%s"',
    (address) =>
      expect(show(open(address))).toEqual({
        address,
        page: { type: 'website', host: 'www.example.com' },
      }),
  )

  it('opens the page of the router', () => {
    expect(pageOf('192.168.1.1')).toEqual({ type: 'router', label: 'RT', settings })

    expect(pageOf('192.168.1.1', offline)).toMatchObject({
      settings: { online: false, internetIp: '' },
    })
  })

  it('opens the page of the printer', () =>
    expect(pageOf('192.168.1.30', withPrinter)).toEqual({
      type: 'printer',
      label: 'printer',
      network: {
        mac: '02:00:00:00:00:30',
        automatic: false,
        ip: '192.168.1.30',
        mask: '255.255.255.0',
        gateway: '',
        dns: [],
        status: 'noInternet',
      },
    }))

  it.each([
    ['nothing without a cable', '192.168.1.1', 'offline', { c: 'c-pc' }],
    ['a name that does not exist', 'printer', 'unknownName', {}],
    ['a name when no server can be asked', 'www.example.com', 'noNameServer', { c: 'c-wan' }],
    ['an address that nobody has', '192.168.1.99', 'unreachable', {}],
    ['an address on the internet without a connection', '8.8.8.8', 'timedOut', { c: 'c-wan' }],
    ['another computer', '192.168.1.20', 'refused', {}],
  ])('cannot open %s', (_name, address, reason, { c }: { c?: string }) => {
    const scenario = c ? withCables(office, patch(c, 'office', null, null)) : office
    expect(pageOf(address, scenario)).toEqual({ type: 'error', host: address, reason })
  })

  it('is offline without an address of its own', () =>
    expect(
      pageOf('192.168.1.1', withDevice(office, deviceId, { network: undefined })),
    ).toMatchObject({ reason: 'offline' }))

  it('takes a router without an address for any other device', () => {
    const twin = { ...office.devices.find(({ id }) => id === 'router')!, router: undefined }

    expect(pageOf('192.168.1.1', withDevice(office, 'router', twin))).toMatchObject({
      reason: 'refused',
    })
  })

  it('forgets the page when the computer is turned off or restarted', () => {
    const state = open('www.example.com', poweredOffice)

    for (const type of ['shutDown', 'restart'] as const) {
      const result = apply(state, { type, deviceId })
      expect(result.ok && show(result.value)).toBeUndefined()
    }
  })

  it('needs an address and a running computer in the room', () => {
    const state = createInitialState(office)
    expect(apply(state, browse(' '))).toEqual({ ok: false, error: 'emptyInput' })

    expect(apply(state, { ...browse('x'), deviceId: 'pc-b' } as Command)).toEqual({
      ok: false,
      error: 'notHere',
    })
  })
})

describe('configureRouter', () => {
  const configure: Extract<Command, { type: 'configureRouter' }> = {
    type: 'configureRouter',
    deviceId,
    ip: '192.168.1.1',
    mask: '255.255.255.0',
    dhcp: true,
    first: '192.168.1.100',
    last: '192.168.1.102',
    reservations: [],
  }

  const automatic: Command = {
    type: 'configureNetwork',
    deviceId,
    automatic: true,
    ip: '',
    mask: '',
    gateway: '',
    preferredDns: '',
    alternateDns: '',
  }

  const run = (state: GameState, ...commands: Command[]): GameState =>
    commands.reduce((current, command) => {
      const result = apply(current, command)
      return result.ok ? result.value : current
    }, state)

  it('has effect on the devices that ask for an address, and lists them', () => {
    const state = run(open('192.168.1.1'), configure, automatic)
    expect(findDevice(state, deviceId)?.network?.ip).toBe('192.168.1.100')

    const own = { mac: '02:00:00:00:00:10', name: 'pc-a', ip: '192.168.1.100' }
    expect(show(state)?.page).toMatchObject({ settings: { leases: [own], reservations: [] } })
    const reservations = [{ mac: own.mac, ip: '192.168.1.50' }]
    const reserved = run(state, { ...configure, reservations })
    // The address changes only when the device asks for one again.
    expect(show(reserved)?.page).toMatchObject({ settings: { leases: [own], reservations } })
  })

  it('accepts a reservation for a device that it has never seen', () => {
    const reservations = [{ mac: '02:00:00:00:00:99', ip: '192.168.1.60' }]
    const state = run(open('192.168.1.1'), { ...configure, reservations })
    expect(show(state)?.page).toMatchObject({ settings: { leases: [], reservations } })
  })

  it('lists the given addresses in their order', () => {
    const router = office.devices.find(({ id }) => id === 'router')!.router!

    const leases = ['192.168.1.101', '192.168.1.20', '192.168.1.100'].map((ip, index) => ({
      mac: `02:00:00:00:00:9${index}`,
      name: 'Phone',
      ip,
    }))

    expect(
      pageOf('192.168.1.1', withDevice(office, 'router', { router: { ...router, leases } })),
    ).toMatchObject({ settings: { leases: [leases[1], leases[2], leases[0]] } })
  })

  it('makes the page disappear from its old address', () => {
    const state = run(open('192.168.1.1'), { ...configure, ip: '192.168.1.2' })
    expect(show(state)?.page).toMatchObject({ type: 'error', reason: 'unreachable' })
    expect(show(run(state, browse('192.168.1.2')))?.page).toMatchObject({ type: 'router' })
  })

  const refusal = (state: GameState, change = {}) => apply(state, { ...configure, ...change })

  it.each<[string, GameState]>([
    ['nothing is open', createInitialState(office)],
    ['another page is open', open('www.example.com')],
    ['a computer is open', open('192.168.1.20')],
    ['no name can be found', open('www.example.com', offline)],
  ])('is refused when %s', (_name, state) =>
    expect(refusal(state)).toEqual({ ok: false, error: 'notHere' }),
  )

  it('refuses a computer that cannot be used, and settings that are not valid', () => {
    const state = open('192.168.1.1')
    expect(refusal(state, { deviceId: 'pc-b' })).toEqual({ ok: false, error: 'notHere' })
    expect(refusal(state, { first: 'x' })).toEqual({ ok: false, error: 'invalidRange' })
  })
})
