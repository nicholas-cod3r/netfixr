import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { isSolved } from './evaluate.ts'
import { createInitialState, type Device, type GameState, type Scenario } from './model.ts'
import { observe } from './observe.ts'
import {
  at,
  laptop,
  office,
  patch,
  printer,
  withCables,
  withDevice,
} from './test-support/scenario.ts'

const address = '192.168.1.30'
const cable = patch('c-printer', 'rack', at('printer', 'lan'), at('switch', '4'))

/** Both computers print on a printer that can be turned off. */
const setUp = (change: Partial<Device> = {}): Scenario => {
  const computers = withDevice(withDevice(office, 'pc-a', { printer: { address } }), 'pc-b', {
    printer: { address },
  })

  return withCables(
    { ...computers, devices: [...computers.devices, { ...printer, on: true, ...change }] },
    cable,
  )
}

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const start = createInitialState(setUp())
/** With the printer at another address than the one that the computers know. */
const moved = createInitialState(setUp({ network: { ip: '192.168.1.99', prefix: 24 } }))

const toRack: Command = { type: 'move', roomId: 'rack' }
const print = (deviceId: string): Command => ({ type: 'printTestPage', deviceId })
const remove = (deviceId: string): Command => ({ type: 'removePrinter', deviceId })

const send = (deviceId: string, printed = 0): Command => ({
  type: 'advancePrinting',
  deviceId,
  phase: 'sendingPage',
  printed,
})

const press: Command = { type: 'pressPower', deviceId: 'printer' }

const configure = (deviceId: string, typed: string): Command => ({
  type: 'configurePrinter',
  deviceId,
  address: typed,
})

const seen = (state: GameState, deviceId: string) =>
  observe(state).devices.find(({ id }) => id === deviceId)

const shown = (state: GameState, deviceId = 'pc-a') => seen(state, deviceId)?.desktop?.printer
const pages = (state: GameState) => seen(run(state, toRack), 'printer')?.printedPages
const refused = (error: string) => ({ ok: false, error })

const canPrint = (state: GameState, printerId = 'printer', deviceId = 'pc-a') =>
  isSolved(state, [{ type: 'canPrint', deviceId, printerId }])

describe('the printer of a computer', () => {
  it('is ready when it can be reached', () => {
    expect(shown(start)).toEqual({ address, status: 'ready', waiting: 0 })
    expect(canPrint(start)).toBe(true)
  })

  it.each<[string, Scenario]>([
    ['has another address', setUp({ network: { ip: '192.168.1.99', prefix: 24 } })],
    ['is off', setUp({ on: false })],
    ['is not connected', withCables(setUp(), { ...cable, ends: [cable.ends[0], null] })],
    [
      'shares its address with another device',
      withDevice(setUp(), 'pc-b', { network: { ip: address, prefix: 24 } }),
    ],
  ])('is offline when it %s', (_name, scenario) => {
    const state = createInitialState(scenario)
    expect(shown(state)?.status).toBe('offline')
    expect(canPrint(state)).toBe(false)
  })

  it('is offline when something else has its address', () => {
    const state = run(start, configure('pc-a', '192.168.1.20'))
    expect(shown(state)?.status).toBe('offline')
    expect(canPrint(state)).toBe(false)
  })

  it('has to be the one that is meant', () => expect(canPrint(start, 'other')).toBe(false))

  it('is missing until it is added', () => {
    const state = createInitialState({ ...setUp(), devices: office.devices })
    expect(shown(state)).toBeUndefined()
    expect(canPrint(state)).toBe(false)
    expect(shown(run(state, configure('pc-a', address)))?.address).toBe(address)
  })
})

describe('a test page', () => {
  it('is in the queue for a while, then comes out with the name of the computer', () => {
    const sending = run(start, print('pc-a'), toRack, print('pc-b'))
    expect(shown(sending, 'pc-b')).toEqual({ address, status: 'ready', waiting: 1 })
    expect(pages(sending)).toBeUndefined()

    // In any room, as the time passes for all of them.
    expect(observe(sending).waiting).toEqual([
      { deviceId: 'pc-a', phase: 'sendingPage', printed: 0 },
      { deviceId: 'pc-b', phase: 'sendingPage', printed: 0 },
    ])

    const state = run(sending, send('pc-a'), send('pc-b'))
    expect(pages(state)).toEqual(['pc-a', 'pc-b'])
    expect(shown(state, 'pc-b')?.waiting).toBe(0)
    expect(observe(state).waiting).toEqual([])
  })

  it('comes after those that were printed before it', () => {
    const state = run(start, print('pc-a'), print('pc-a'), send('pc-a'))
    expect(shown(state)?.waiting).toBe(1)
    expect(observe(state).waiting).toEqual([{ deviceId: 'pc-a', phase: 'sendingPage', printed: 1 }])
    expect(apply(state, send('pc-a'))).toEqual(refused('nothingHappens'))
    expect(pages(run(state, send('pc-a', 1)))).toEqual(['pc-a', 'pc-a'])
  })

  it('cannot come out without being printed', () => {
    for (const deviceId of ['pc-a', 'socket', 'nothing']) {
      expect(apply(start, send(deviceId))).toEqual(refused('nothingHappens'))
    }
  })

  it('leaves the other computers and printers as they are', () => {
    expect(pages(start)).toBeUndefined()
    expect(seen(run(start, print('pc-a'), send('pc-a')), 'pc-a')).not.toHaveProperty('printedPages')
  })

  it('waits for the printer, and is then sent by itself', () => {
    const waiting = run(moved, print('pc-a'), print('pc-a'))
    expect(shown(waiting)).toEqual({ address, status: 'offline', waiting: 2 })
    expect(observe(waiting).waiting).toEqual([])
    expect(apply(waiting, send('pc-a'))).toEqual(refused('nothingHappens'))

    const fixed = run(waiting, toRack, {
      type: 'configureNetwork',
      deviceId: 'printer',
      automatic: false,
      ip: address,
      mask: '255.255.255.0',
      gateway: '',
      preferredDns: '',
      alternateDns: '',
    })

    expect(pages(run(fixed, send('pc-a'), send('pc-a', 1)))).toEqual(['pc-a', 'pc-a'])
  })

  it('goes to the new address of the printer, even after a restart', () => {
    const waiting = run(moved, print('pc-a'), { type: 'restart', deviceId: 'pc-a' })
    expect(shown(waiting)?.waiting).toBe(1)
    expect(pages(run(waiting, configure('pc-a', ' 192.168.1.99 '), send('pc-a')))).toEqual(['pc-a'])
  })

  it('is forgotten with the printer that it was waiting for', () => {
    const removed = run(moved, print('pc-a'), remove('pc-a'))
    expect(shown(removed)).toBeUndefined()
    const added = run(removed, configure('pc-a', '192.168.1.99'))
    expect(shown(added)).toEqual({ address: '192.168.1.99', status: 'ready', waiting: 0 })
    expect(pages(added)).toBeUndefined()
  })

  it('lies on the printer also when that is off', () => {
    const state = run(start, print('pc-a'), send('pc-a'), toRack, press)
    expect(seen(state, 'printer')?.panel).toBeUndefined()
    expect(pages(state)).toEqual(['pc-a'])
  })
})

describe('a printer that is turned on', () => {
  const warmUp = (starts: number): Command => ({
    type: 'finishWarmUp',
    deviceId: 'printer',
    phase: 'warmingUp',
    starts,
  })

  const cold = run(start, toRack, press, press)

  it('is offline for the computers until it is warm', () => {
    expect(observe(start).waiting).toEqual([])
    expect(shown(cold, 'pc-b')?.status).toBe('offline')

    expect(observe(cold).waiting).toEqual([{ deviceId: 'printer', phase: 'warmingUp', starts: 1 }])

    const warm = run(cold, warmUp(1))
    expect(shown(warm, 'pc-b')?.status).toBe('ready')
    expect(observe(warm).waiting).toEqual([])
    expect(apply(warm, warmUp(1))).toEqual(refused('nothingHappens'))
  })

  it('gets the pages that wait for it only then', () => {
    const waiting = run(cold, print('pc-b'))
    expect(apply(waiting, send('pc-b'))).toEqual(refused('nothingHappens'))
    expect(pages(run(waiting, warmUp(1), send('pc-b')))).toEqual(['pc-b'])
  })

  it('begins anew when it is turned off meanwhile', () => {
    const off = run(cold, press)
    expect(observe(off).waiting).toEqual([])
    const again = run(off, press)
    expect(apply(again, warmUp(1))).toEqual(refused('nothingHappens'))
    expect(shown(run(again, warmUp(2)), 'pc-b')?.status).toBe('ready')
  })

  it('counts as one that can be printed on, so that nobody has to wait for it', () =>
    expect(canPrint(cold)).toBe(true))
})

describe('the printed pages', () => {
  const discard = (deviceId: string): Command => ({ type: 'discardPages', deviceId })
  const printed = run(start, print('pc-a'), print('pc-a'), print('pc-a'), send('pc-a'), toRack)

  it('can be thrown away together, also when the printer is off', () => {
    const state = run(printed, send('pc-a', 1), press, discard('printer'))
    expect(pages(state)).toBeUndefined()
    expect(apply(state, discard('printer'))).toEqual(refused('notHere'))
  })

  it('do not hold up those that are still to come', () => {
    const state = run(printed, discard('printer'))
    expect(observe(state).waiting).toEqual(observe(printed).waiting)
    expect(pages(run(state, send('pc-a', 1)))).toEqual(['pc-a'])
  })

  it('can only be thrown away where they are', () => {
    const office: Command = { type: 'move', roomId: 'office' }
    expect(apply(run(printed, office), discard('printer'))).toEqual(refused('notHere'))
    expect(apply(printed, discard('switch'))).toEqual(refused('notHere'))
  })
})

describe('the settings of the printer', () => {
  it.each(['', 'printer', '192.168.1', '192.168.1.256', '127.0.0.1'])(
    'refuse "%s", which is no address',
    (typed) => expect(apply(start, configure('pc-a', typed))).toEqual(refused('invalidIp')),
  )

  it('can only be changed in front of a computer that is running', () => {
    for (const command of [configure, print, remove]) {
      expect(apply(start, command('pc-b', address))).toEqual(refused('notHere'))
      expect(apply(start, command('socket', address))).toEqual(refused('notAComputer'))
    }
  })

  it('have to be there for printing or removing', () => {
    const removed = run(start, remove('pc-a'))

    for (const command of [print, remove]) {
      expect(apply(removed, command('pc-a'))).toEqual(refused('notHere'))
    }
  })

  it('do not exist on Linux', () => {
    const state = createInitialState(withDevice(setUp(), 'pc-a', { system: 'linux' }))

    for (const command of [configure, print, remove]) {
      expect(apply(state, command('pc-a', address))).toEqual(refused('notHere'))
    }
  })

  it('belong to the system in which they were made', () => {
    const start: Command = { type: 'startSystem', deviceId: 'laptop', system: 'linux' }

    const windows = run(
      createInitialState({ ...office, devices: [...office.devices, laptop('office')] }),
      { type: 'pressPower', deviceId: 'laptop' },
      configure('laptop', address),
      print('laptop'),
    )

    const linux = run(windows, start)
    expect(shown(linux, 'laptop')).toBeUndefined()
    const back = run(linux, { ...start, system: 'windows' })
    expect(shown(back, 'laptop')).toEqual({ address, status: 'offline', waiting: 1 })
  })
})
