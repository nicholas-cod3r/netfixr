import { describe, expect, it } from 'vitest'
import { observeBrowser } from './browser.ts'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState, type Scenario } from './model.ts'
import { observe } from './observe.ts'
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
  devices: [
    { mac: '02:00:00:00:00:10', name: 'pc-a', ip: '192.168.1.10', automatic: false },
    { mac: '02:00:00:00:00:20', name: 'pc-b', ip: '192.168.1.20', automatic: false },
  ],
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

  it.each([
    ['weather', 'weather'],
    [' Is the internet down? ', 'Is the internet down?'],
    ['what is 192.168.1.1', 'what is 192.168.1.1'],
  ])('searches for what is no address: "%s"', (address, query) =>
    expect(pageOf(address)).toEqual({ type: 'search', query }),
  )

  it.each(['http://printer', 'printer/', 'printer:80', 'localhost'])(
    'does not search for "%s"',
    (address) => expect(pageOf(address)?.type).toBe('error'),
  )

  it.each([
    ['noNameServer', 'c-wan'],
    ['offline', 'c-pc'],
  ])('needs the network to search: %s', (reason, cable) =>
    expect(pageOf('weather', withCables(office, patch(cable, 'office', null, null)))).toEqual({
      type: 'error',
      host: 'search.example',
      reason,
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
    ['a name that does not exist', 'printer.lan', 'unknownName', {}],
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
  const [, pcB] = settings.devices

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

    const own = { mac: '02:00:00:00:00:10', name: 'pc-a', ip: '192.168.1.100', automatic: true }
    expect(show(state)?.page).toMatchObject({ settings: { devices: [pcB, own], reservations: [] } })
    const reservations = [{ mac: own.mac, ip: '192.168.1.50' }]
    const reserved = run(state, { ...configure, reservations })
    // The address changes only when the device asks for one again.
    expect(show(reserved)?.page).toMatchObject({ settings: { devices: [pcB, own], reservations } })
  })

  it('accepts a reservation for a device that it has never seen', () => {
    const reservations = [{ mac: '02:00:00:00:00:99', ip: '192.168.1.60' }]
    const state = run(open('192.168.1.1'), { ...configure, reservations })
    expect(show(state)?.page).toMatchObject({ settings: { reservations } })
  })

  describe('the list of devices', () => {
    const list = (state: GameState): string[] => {
      const page = show(state)?.page

      return page?.type === 'router'
        ? page.settings.devices.map(({ name, ip, automatic: isGiven }) =>
            [name, ip, isGiven ? 'DHCP' : 'static'].join(' '),
          )
        : []
    }

    const openWith = (scenario: Scenario) => open('192.168.1.1', scenario)
    const router = office.devices.find(({ id }) => id === 'router')!.router!

    it('has the devices whose address was set by hand, and those of the router, in order', () => {
      const leases = ['192.168.1.101', '192.168.1.15', '192.168.1.100'].map((ip, index) => ({
        mac: `02:00:00:00:00:9${index}`,
        name: 'Phone',
        ip,
      }))

      const scenario = withDevice(withPrinter, 'router', { router: { ...router, leases } })

      expect(list(openWith(scenario))).toEqual([
        'pc-a 192.168.1.10 static',
        'Phone 192.168.1.15 DHCP',
        'pc-b 192.168.1.20 static',
        'printer 192.168.1.30 static',
        'Phone 192.168.1.100 DHCP',
        'Phone 192.168.1.101 DHCP',
      ])
    })

    it.each<[string, Scenario]>([
      ['is not connected', withCables(office, patch('c-pc-b', 'rack', at('pc-b', 'lan'), null))],
      [
        'has an address of another network',
        withDevice(office, 'pc-b', { network: { ip: '192.168.2.20', prefix: 24 } }),
      ],
      [
        'has made up an address, because nobody gave it any',
        withDevice(office, 'pc-b', { automatic: true }),
      ],
    ])('misses a device that %s', (_name, scenario) =>
      expect(list(openWith(scenario))).toEqual(['pc-a 192.168.1.10 static']),
    )

    it('misses a device that is turned off, until it is turned on', () => {
      const scenario = withDevice(withPrinter, 'printer', { on: false })
      expect(list(openWith(scenario))).not.toContain('printer 192.168.1.30 static')

      const turnedOn = run(
        openWith(scenario),
        { type: 'move', roomId: 'rack' },
        { type: 'pressPower', deviceId: 'printer' },
      )

      expect(list(turnedOn)).toContain('printer 192.168.1.30 static')
    })

    it('still has the address that is kept for a device after another was set by hand', () => {
      const given = run(openWith(office), configure, automatic)
      const byHand = { ...automatic, automatic: false, mask: '255.255.255.0' } as const

      expect(list(run(given, { ...byHand, ip: '192.168.1.50' }))).toEqual([
        'pc-b 192.168.1.20 static',
        'pc-a 192.168.1.50 static',
        'pc-a 192.168.1.100 DHCP',
      ])

      // The same one is not listed twice.
      expect(list(run(given, { ...byHand, ip: '192.168.1.100' }))).toEqual([
        'pc-b 192.168.1.20 static',
        'pc-a 192.168.1.100 static',
      ])
    })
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

  describe('without a computer', () => {
    const inRack = (scenario: Scenario) => createInitialState({ ...scenario, startRoomId: 'rack' })

    const openRouter: Command = { type: 'browse', deviceId: 'router', address: 'RT' }
    const configureHere: Command = { ...configure, deviceId: 'router', ip: '192.168.1.2' }

    const pageHere = (state: GameState) =>
      observe(state).devices.find(({ id }) => id === 'router')?.routerPage

    it('shows the page on the router itself once it is opened, even without a cable', () => {
      const unplugged = withCables(office, patch('c-router', 'rack', null, null))
      const state = inRack(unplugged)
      expect(pageHere(state)).toBeUndefined()
      expect(pageHere(run(state, openRouter))).toEqual({ ...settings, devices: [] })
      expect(pageHere(run(inRack(office), openRouter))).toEqual(settings)
    })

    it('saves the settings, and keeps the page open at a new address', () => {
      const state = inRack(office)
      expect(apply(state, configureHere)).toEqual({ ok: false, error: 'notHere' })

      expect(pageHere(run(state, openRouter, configureHere))).toMatchObject({
        ip: '192.168.1.2',
        dhcp: { enabled: true },
      })
    })

    it('needs a running router in the room', () => {
      expect(apply(createInitialState(office), openRouter)).toEqual({ ok: false, error: 'notHere' })
      const unplug: Command = { type: 'unplugCable', cableId: 'p-router', end: 1 }
      const state = run(inRack(poweredOffice), openRouter, unplug)
      expect(pageHere(state)).toBeUndefined()
      expect(apply(state, openRouter)).toEqual({ ok: false, error: 'poweredOff' })
    })
  })

  it('refuses a computer that cannot be used, and settings that are not valid', () => {
    const state = open('192.168.1.1')
    expect(refusal(state, { deviceId: 'pc-b' })).toEqual({ ok: false, error: 'notHere' })
    expect(refusal(state, { first: 'x' })).toEqual({ ok: false, error: 'invalidRange' })
  })
})
