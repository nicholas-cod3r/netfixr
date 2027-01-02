import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { isMet } from './evaluate.ts'
import {
  createInitialState,
  type Condition,
  type Device,
  type GameState,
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

const run = (scenario: Scenario, ...commands: Command[]): GameState =>
  commands.reduce((state, command) => {
    const result = apply(state, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, createInitialState(scenario))

const router = office.devices.find(({ id }) => id === 'router')!

const withRouter = (change: Partial<Device>): Scenario =>
  withDevice(office, 'router', { sticker: '192.168.1.1', ...change })

/** A router that gives addresses from this one on, and a computer that has got one. */
const withDhcp = (first: string, last = '192.168.1.199'): Scenario =>
  withDevice(
    withRouter({ router: { ...router.router!, dhcp: { enabled: true, first, last } } }),
    'pc-a',
    { automatic: true },
  )

const toRack: Command = { type: 'move', roomId: 'rack' }
const openPage: Command = { type: 'browse', deviceId: 'pc-a', address: 'http://192.168.1.1/' }

const configureRouter = (first: string): Command => ({
  type: 'configureRouter',
  deviceId: 'pc-a',
  ip: '192.168.1.1',
  mask: '255.255.255.0',
  dhcp: true,
  first,
  last: '192.168.1.199',
  reservations: [],
})

const linux = withDevice(office, 'pc-a', { system: 'linux' })
const type = (input: string): Command => ({ type: 'runTerminal', deviceId: 'pc-a', input })
const pull = (cableId: string, end: 0 | 1): Command => ({ type: 'unplugCable', cableId, end })

describe('isMet', () => {
  it.each<[string, Condition, GameState, GameState]>([
    [
      'power, also when the device is turned off',
      { type: 'hasPower', deviceId: 'pc-a' },
      run(poweredOffice, { type: 'pressPower', deviceId: 'pc-a' }),
      run(poweredOffice, pull('p-pc', 0)),
    ],
    [
      'a link',
      { type: 'hasLink', deviceId: 'pc-a' },
      run(office),
      run(office, toRack, pull('c-panel', 1)),
    ],
    [
      'a cable with both of its ends plugged in',
      { type: 'isConnected', deviceId: 'panel', portId: 'front' },
      run(office),
      run(office, toRack, pull('c-panel', 1)),
    ],
    [
      'a cable in the port',
      { type: 'isConnected', deviceId: 'panel', portId: 'front' },
      run(office),
      run(office, toRack, pull('c-panel', 0)),
    ],
    [
      'a cable without broken wires',
      { type: 'isSound', cableId: 'wall' },
      run(office),
      run(withCables(office, { ...office.cables[0]!, brokenWires: [3] })),
    ],
    [
      'a repaired cable',
      { type: 'isSound', cableId: 'wall' },
      run(withCables(office, { ...office.cables[0]!, brokenWires: [3] }), {
        type: 'callTechnician',
        port: at('socket', 'front'),
        fault: 'brokenWire',
      }),
      run(withCables(office, { ...office.cables[0]!, brokenWires: [8] })),
    ],
    [
      'a router with an internet connection',
      { type: 'isOnline', deviceId: 'router' },
      run(withRouter({})),
      run(withRouter({}), toRack, pull('c-wan', 1)),
    ],
    [
      'a router at the address that is printed on it',
      { type: 'isOnline', deviceId: 'router' },
      run(withRouter({})),
      run(withRouter({ network: { ip: '192.168.1.2', prefix: 24 } })),
    ],
    [
      'a router that the office can use',
      { type: 'isOnline', deviceId: 'router' },
      run(withRouter({})),
      run(withRouter({}), toRack, pull('c-router', 0)),
    ],
    ['an open page', { type: 'isOpen', deviceId: 'router' }, run(office, openPage), run(office)],
    [
      'the page of the router, not of another device',
      { type: 'isOpen', deviceId: 'router' },
      run(office, openPage),
      run(office, { ...openPage, address: 'www.example.com' }),
    ],
    [
      'a file that is open for editing',
      { type: 'isEditing', deviceId: 'pc-a', path: '/etc/resolv.conf' },
      run(linux, type('sudo nano /etc/resolv.conf')),
      run(linux),
    ],
    [
      'a file that can be saved',
      { type: 'isEditing', deviceId: 'pc-a', path: '/etc/resolv.conf' },
      run(linux, type('sudo nano /etc/resolv.conf')),
      run(linux, type('nano /etc/resolv.conf')),
    ],
    [
      'the right file',
      { type: 'isEditing', deviceId: 'pc-a', path: '/etc/resolv.conf' },
      run(linux, type('sudo nano /etc/resolv.conf')),
      run(linux, type('sudo nano /etc/hostname')),
    ],
    [
      'an address that the router would give again',
      { type: 'hasCurrentAddress', deviceId: 'pc-a' },
      run(withDhcp('192.168.1.100')),
      run(withDhcp('192.168.1.100'), openPage, configureRouter('192.168.1.150')),
    ],
    [
      'an address that was renewed',
      { type: 'hasCurrentAddress', deviceId: 'pc-a' },
      run(
        withDhcp('192.168.1.100'),
        openPage,
        configureRouter('192.168.1.150'),
        type('ipconfig /renew'),
      ),
      run(withDhcp('192.168.1.100'), openPage, configureRouter('192.168.1.150')),
    ],
  ])('asks for %s', (_name, condition, good, bad) => {
    expect(isMet(good, condition)).toBe(true)
    expect(isMet(bad, condition)).toBe(false)
  })

  it('has nothing against an address that was set by hand, or is missing for lack of a link', () => {
    const condition: Condition = { type: 'hasCurrentAddress', deviceId: 'pc-a' }
    const unplugged = withCables(office, patch('c-pc', 'office', null, null))
    expect(isMet(run(office), condition)).toBe(true)
    expect(isMet(run(withDevice(unplugged, 'pc-a', { automatic: true })), condition)).toBe(true)
  })

  it('is false for what does not exist', () => {
    const state = run(office)
    expect(isMet(state, { type: 'isSound', cableId: 'nope' })).toBe(false)
    expect(isMet(state, { type: 'hasCurrentAddress', deviceId: 'nope' })).toBe(false)
  })
})
