import { describe, expect, it } from 'vitest'
import { findLinkLight } from './activity.ts'
import { apply, type Command } from './commands.ts'
import { isComputer, withDefaultSystem, withOtherSystem } from './computer.ts'
import { createInitialState, type GameState } from './model.ts'
import { observe } from './observe.ts'
import { at, laptop, office, printer, spareCable, withDevice } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const deviceId = 'laptop'
const router = office.devices.find(({ id }) => id === 'router')!.router!

const setUp = (dhcp: boolean): GameState =>
  createInitialState(
    withDevice(
      {
        ...office,
        startRoomId: 'rack',
        devices: [...office.devices, laptop()],
        cables: [...office.cables, spareCable()],
      },
      'router',
      { router: { ...router, dhcp: { ...router.dhcp, enabled: dhcp } } },
    ),
  )

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const place: Command = { type: 'placeTool', toolId: deviceId }
const pack: Command = { type: 'packTool', toolId: deviceId }
const power: Command = { type: 'pressPower', deviceId }
const restart: Command = { type: 'restart', deviceId }

const toLinux: Command = { type: 'startSystem', deviceId, system: 'linux' }
const toWindows: Command = { type: 'startSystem', deviceId, system: 'windows' }

const connect: Command[] = [
  { type: 'placeTool', toolId: 'spare' },
  { type: 'plugCable', cableId: 'spare', end: 0, port: at(deviceId, 'lan') },
  { type: 'plugCable', cableId: 'spare', end: 1, port: at('switch', '4') },
]

const type = (input: string): Command => ({ type: 'runTerminal', deviceId, input })

const configure = (ip: string): Command => ({
  type: 'configureNetwork',
  deviceId,
  automatic: false,
  ip,
  mask: '255.255.255.0',
  gateway: '',
  preferredDns: '',
  alternateDns: '',
})

const of = (state: GameState) => findDevice(state, deviceId)!

const desktopOf = (state: GameState) =>
  observe(state).devices.find(({ id }) => id === deviceId)!.desktop

const [served, unserved] = [setUp(true), setUp(false)]

describe('isComputer', () => {
  it('tells computers from other devices with an address', () =>
    expect([office.devices[0]!, laptop(), printer].map(isComputer)).toEqual([true, true, false]))
})

describe('the laptop', () => {
  it('needs no electricity, but has to be turned on', () => {
    const here = run(served, place)
    expect(desktopOf(here)).toBeUndefined()
    expect(apply(here, type('help'))).toEqual({ ok: false, error: 'poweredOff' })
    expect(desktopOf(run(here, power))).toMatchObject({ system: 'windows', otherSystem: 'linux' })
  })

  it('can be used only outside of the bag', () => {
    expect(apply(served, power)).toEqual({ ok: false, error: 'notHere' })

    expect(observe(served).tools).toContainEqual({
      id: deviceId,
      kind: 'laptop',
      label: 'NB',
      roomId: null,
    })
  })

  it('is on the network of the port that it is plugged into', () => {
    const state = run(served, place, ...connect, power)
    expect(of(state).network).toMatchObject({ ip: '192.168.1.100', gateway: '192.168.1.1' })
    expect(desktopOf(state)?.network.status).toBe('connected')
    expect(findLinkLight(state, at('switch', '4'))).toBe('light')
    const opened = run(state, { type: 'browse', deviceId, address: '192.168.1.1' })
    expect(desktopOf(opened)?.browser?.page.type).toBe('router')
  })

  it('needs an address by hand where the router gives none', () => {
    const state = run(unserved, place, ...connect, power)
    expect(of(state).network?.ip).toMatch(/^169\.254\./)
    const ping = run(state, configure('192.168.1.50'), type('ping 192.168.1.1'))
    expect(ping.terminals[deviceId]!.entries[0]!.output[2]).toContain('Reply from 192.168.1.1')
  })

  it('goes into the bag without its cable, and so without an address', () => {
    const packed = run(served, place, ...connect, power, pack)
    expect(findLinkLight(packed, at('switch', '4'))).toBe('off')
    expect(of(packed).network?.ip).not.toBe('192.168.1.100')
  })

  it('is found in the bag as it was left, unless it was turned off', () => {
    const used = run(served, place, power, type('help'))

    const linesAfter = (...commands: Command[]) =>
      desktopOf(run(used, ...commands))?.terminal.entries.length

    const away: Command[] = [pack, { type: 'move', roomId: 'office' }, place]
    expect(linesAfter(...away)).toBe(1)
    expect(linesAfter({ type: 'shutDown', deviceId }, ...away)).toBeUndefined()
    expect(linesAfter({ type: 'shutDown', deviceId }, ...away, power)).toBe(0)
  })
})

describe('two systems', () => {
  const windows = run(unserved, place, ...connect, power)
  const linux = run(windows, toLinux)

  it('starts with an empty screen when the other one is chosen', () => {
    const after = run(windows, type('help'), { type: 'browse', deviceId, address: 'a' }, toLinux)
    expect(desktopOf(after)).toMatchObject({ system: 'linux', otherSystem: 'windows', starts: 2 })
    expect(desktopOf(after)?.terminal.entries).toEqual([])
    expect(desktopOf(after)).not.toHaveProperty('browser')
  })

  it.each<[string, Command[]]>([
    ['restarted', [restart]],
    ['turned off and on', [power, power]],
    ['shut down and turned on', [{ type: 'shutDown', deviceId }, power]],
  ])('is Windows again after it was %s', (_name, commands) => {
    expect(desktopOf(linux)?.system).toBe('linux')
    expect(desktopOf(run(linux, ...commands))?.system).toBe('windows')
    expect(desktopOf(run(windows, ...commands))?.system).toBe('windows')
  })

  it('have settings of their own, but the same network card', () => {
    const set = run(windows, configure('192.168.1.50'), toLinux)
    expect(of(set).network?.ip).toMatch(/^169\.254\./)
    const both = run(set, type('sudo ip address add 192.168.1.51/24 dev eth0'), restart)
    expect(of(both).network?.ip).toBe('192.168.1.50')
    expect(of(run(both, toLinux)).network?.ip).toBe('192.168.1.51')
    expect(of(both).mac).toBe(of(windows).mac)
  })

  it('ask the router for an address again', () => {
    const state = run(served, place, ...connect, power, toLinux)
    expect(of(state).network?.ip).toBe('192.168.1.100')
    expect(of(state).otherSystem?.network).toBeUndefined()
  })

  it('can be chosen only when there is another one, on a running computer in the room', () => {
    expect(apply(windows, toWindows)).toEqual({ ok: false, error: 'notHere' })
    const single = run(served, { type: 'move', roomId: 'rack' })
    expect(apply(single, { ...toLinux, deviceId: 'pc-b' })).toEqual({ ok: false, error: 'notHere' })
    expect(apply(run(windows, power), toLinux)).toEqual({ ok: false, error: 'poweredOff' })
    expect(apply(served, toLinux)).toEqual({ ok: false, error: 'notHere' })
  })

  it('do not concern a computer with only one', () => {
    const pc = office.devices[0]!
    expect([withOtherSystem(pc), withDefaultSystem(pc)]).toEqual([pc, pc])
  })
})
