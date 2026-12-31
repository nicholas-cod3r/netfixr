import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { isSelfAssigned } from './dhcp.ts'
import {
  createInitialState,
  type Device,
  type GameState,
  type Lease,
  type Reservation,
  type Scenario,
} from './model.ts'
import {
  at,
  office,
  patch,
  poweredOffice,
  withCables,
  withDevice,
} from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const [first, last] = ['192.168.1.100', '192.168.1.102']
const [macA, macB] = ['02:00:00:00:00:10', '02:00:00:00:00:20']

interface Change {
  readonly dhcp?: Partial<NonNullable<Device['router']>['dhcp']>
  readonly reservations?: readonly Reservation[]
  readonly leases?: readonly Lease[]
}

/** Both computers ask for an address, and the router gives three of them. */
const automatic = (
  { dhcp, reservations = [], leases = [] }: Change = {},
  scenario: Scenario = office,
): Scenario => {
  const client = { automatic: true, network: undefined }

  return withDevice(withDevice(withDevice(scenario, 'pc-a', client), 'pc-b', client), 'router', {
    router: {
      internetIp: '198.51.100.24',
      dhcp: { enabled: true, first, last, ...dhcp },
      reservations,
      leases,
    },
  })
}

const byHand = (ip: string): Partial<Device> => ({
  automatic: false,
  network: { ip, prefix: 24 },
})

const inRack = (scenario: Scenario): GameState =>
  createInitialState({ ...scenario, startRoomId: 'rack' })

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const ipOf = (state: GameState, id = 'pc-b') => findDevice(state, id)?.network?.ip
const leasesOf = (state: GameState) => findDevice(state, 'router')!.router!.leases
const isAlone = (state: GameState, id?: string) => isSelfAssigned({ ip: ipOf(state, id) ?? '' })

const unplug: Command = { type: 'unplugCable', cableId: 'c-pc-b', end: 1 }
const plug: Command = { type: 'plugCable', cableId: 'c-pc-b', end: 1, port: at('switch', '3') }
const unplugRouter: Command = { type: 'unplugCable', cableId: 'c-router', end: 0 }

const plugRouter: Command = {
  type: 'plugCable',
  cableId: 'c-router',
  end: 0,
  port: at('switch', '2'),
}

/** The router with other settings, as if somebody had changed them. */
const reconfigure = (state: GameState, change: Change): GameState => ({
  ...state,
  devices: state.devices.map((device) =>
    device.id === 'router'
      ? {
          ...device,
          router: {
            ...device.router!,
            ...change,
            dhcp: { ...device.router!.dhcp, ...change.dhcp },
          },
        }
      : device,
  ),
})

describe('automatic addresses', () => {
  it('come from the router, together with everything else', () => {
    const state = inRack(automatic())

    expect(findDevice(state, 'pc-a')?.network).toEqual({
      ip: first,
      prefix: 24,
      gateway: '192.168.1.1',
      dns: ['192.168.1.1'],
    })

    expect(ipOf(state)).toBe('192.168.1.101')

    expect(leasesOf(state)).toEqual([
      { mac: macA, name: 'pc-a', ip: first },
      { mac: macB, name: 'pc-b', ip: '192.168.1.101' },
    ])
  })

  it('replace the settings that the scenario has for the device', () => {
    const network = { ip: '10.0.0.1', prefix: 8 }
    expect(ipOf(inRack(withDevice(automatic(), 'pc-a', { network })), 'pc-a')).toBe(first)
  })

  it('leave the settings alone that were made by hand', () => {
    const state = inRack(withDevice(automatic(), 'pc-b', byHand('10.0.0.1')))
    expect(ipOf(state)).toBe('10.0.0.1')
    expect(leasesOf(state)).toEqual([{ mac: macA, name: 'pc-a', ip: first }])
  })

  it('are never the same as one that is used already, also not that of the router', () => {
    const scenario = withDevice(automatic(), 'pc-a', byHand(first))
    expect(ipOf(inRack(scenario))).toBe('192.168.1.101')
    expect(ipOf(inRack(automatic({ dhcp: { first: '192.168.1.1' } })), 'pc-a')).toBe('192.168.1.2')
  })

  it.each([
    ['is no server', automatic({ dhcp: { enabled: false } })],
    ['is a router without an address', withDevice(automatic(), 'router', { network: undefined })],
    ['are no free addresses', automatic({ dhcp: { first: '192.168.1.1', last: '192.168.1.1' } })],
  ])('are made up when there %s', (_name, scenario) => {
    const state = inRack(scenario)
    expect([isAlone(state), isAlone(state, 'pc-a')]).toEqual([true, true])
    expect(ipOf(state)).not.toBe(ipOf(state, 'pc-a'))
    expect(findDevice(state, 'pc-b')?.network).not.toHaveProperty('gateway')
  })

  it('run out', () => {
    const state = inRack(automatic({ dhcp: { last: first } }))
    expect([ipOf(state, 'pc-a'), isAlone(state)]).toEqual([first, true])
  })

  it('are also taken by devices that are not in the office', () => {
    const guest = { mac: '02:00:00:00:00:99', name: 'Phone', ip: first }
    const state = inRack(automatic({ leases: [guest] }))
    expect([ipOf(state, 'pc-a'), ipOf(state)]).toEqual(['192.168.1.101', last])
    expect(leasesOf(state)[0]).toEqual(guest)
  })

  it.each<[string, Command[]]>([
    ['is connected again', [unplug, plug]],
    ['is restarted', [{ type: 'restart', deviceId: 'pc-b' }]],
    ['is told to', [{ type: 'runTerminal', deviceId: 'pc-b', input: 'ipconfig /renew' }]],
  ])('are not asked for again until the device %s', (_name, commands) => {
    const cut = inRack(
      withCables(automatic(), patch('c-router', 'rack', null, at('router', 'lan'))),
    )

    const repaired = run(cut, plugRouter)
    expect([isAlone(cut), isAlone(repaired)]).toEqual([true, true])
    expect(isAlone(run(repaired, ...commands))).toBe(false)
  })

  it('stay when the router is gone or has other settings', () => {
    const state = inRack(automatic())
    expect(ipOf(run(state, unplugRouter))).toBe('192.168.1.101')
    const other = reconfigure(state, { dhcp: { last: first } })
    expect(ipOf(run(other, { type: 'move', roomId: 'rack' }))).toBe('192.168.1.101')
  })

  it('are lost with the connection, but the router remembers them', () => {
    const start = inRack(automatic())
    const state = run(start, unplug)
    expect(ipOf(state)).toBeUndefined()
    expect(ipOf(run(state, plug))).toBe('192.168.1.101')
  })

  it.each([
    ['is outside of the range by now', { dhcp: { first: '192.168.1.102' } }, '192.168.1.102'],
    ['was above the range', { dhcp: { first: '192.168.1.90', last: first } }, '192.168.1.90'],
    [
      'was reserved for somebody else',
      { reservations: [{ mac: macA, ip: '192.168.1.101' }] },
      '192.168.1.102',
    ],
    [
      'was replaced by a reservation',
      { reservations: [{ mac: macB, ip: '192.168.1.50' }] },
      '192.168.1.50',
    ],
  ])('are different when the earlier one %s', (_name, change, ip) => {
    const state = reconfigure(run(inRack(automatic()), unplug), change)
    expect(ipOf(run(state, plug))).toBe(ip)
  })

  it('are not given twice, even while the first owner is away', () => {
    const state = run(inRack(automatic({ dhcp: { last: first } })), unplug)

    const nobody = withCables(
      automatic({ dhcp: { last: first } }),
      patch('c-pc', 'office', null, null),
    )

    expect(ipOf(inRack(nobody))).toBe(first)
    expect(isAlone(run(state, plug))).toBe(true)
  })

  it('are lost with the power and at a restart', () => {
    const start = createInitialState(automatic({}, poweredOffice))
    const off = run(start, { type: 'shutDown', deviceId: 'pc-a' })
    expect(ipOf(off, 'pc-a')).toBeUndefined()
    expect(ipOf(run(off, { type: 'pressPower', deviceId: 'pc-a' }), 'pc-a')).toBe(first)

    const moved = reconfigure(start, { dhcp: { first: '192.168.1.102' } })
    const restarted = run(moved, { type: 'restart', deviceId: 'pc-a' })
    expect(ipOf(restarted, 'pc-a')).toBe('192.168.1.102')
  })

  it('come only from the inner side of the router', () => {
    const wrongSide = withCables(
      automatic(),
      patch('c-wan', 'rack', null, null),
      patch('c-router', 'rack', at('switch', '2'), at('router', 'wan')),
    )

    expect(isAlone(inRack(wrongSide))).toBe(true)
  })
})
