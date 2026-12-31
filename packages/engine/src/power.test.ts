import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState, type Scenario } from './model.ts'
import { connectorFor, findPowerLight, isRunning, isSupplied } from './power.ts'
import {
  at,
  cord,
  office,
  power,
  poweredOffice,
  withCables,
  withDevice,
} from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const play = (scenario: Scenario, ...commands: Command[]): GameState =>
  commands.reduce((state, command) => {
    const result = apply(state, command)

    if (!result.ok) {
      throw new Error(result.error)
    }

    return result.value
  }, createInitialState(scenario))

const device = (state: GameState, id: string) => findDevice(state, id)!
const runs = (state: GameState, id: string) => isRunning(state, device(state, id))
const light = (state: GameState, id: string) => findPowerLight(state, device(state, id))

const toRack: Command = { type: 'move', roomId: 'rack' }
const pull = (cableId: string, end: 0 | 1 = 0): Command => ({ type: 'unplugCable', cableId, end })
const press = (deviceId: string): Command => ({ type: 'pressPower', deviceId })

describe('connectorFor', () => {
  it.each([
    ['patch', 0, 'rj45'],
    ['patch', 1, 'rj45'],
    ['fixed', 1, 'rj45'],
    ['power', 0, 'schuko'],
    ['power', 1, 'inlet'],
    ['cord', 0, 'c13'],
    ['cord', 1, 'captive'],
  ] as const)('end of a %s cable, %i: %s', (kind, end, expected) =>
    expect(connectorFor(kind, end)).toBe(expected),
  )
})

describe('isRunning', () => {
  it('needs no electricity without an inlet', () =>
    expect(runs(createInitialState(office), 'pc-a')).toBe(true))

  it('needs a supply through the inlet', () => {
    const state = createInitialState(poweredOffice)

    expect(['pc-a', 'ups', 'strip', 'switch', 'router'].map((id) => runs(state, id))).not.toContain(
      false,
    )
  })

  it.each([
    ['at the outlet', 0],
    ['at the device', 1],
  ] as const)('ends when the cable is pulled out %s', (_name, end) =>
    expect(runs(play(poweredOffice, toRack, pull('p-switch', end)), 'switch')).toBe(false),
  )

  it('starts by itself when power returns, if there is no power button', () => {
    const port = at('strip', '1')
    const back: Command = { type: 'plugCable', cableId: 'p-switch', end: 0, port }
    expect(runs(play(poweredOffice, toRack, pull('p-switch'), back), 'switch')).toBe(true)
  })

  it('goes on from the battery of the UPS, but not when the UPS is turned off', () => {
    const onBattery = play(poweredOffice, toRack, pull('p-ups'))
    expect([runs(onBattery, 'ups'), runs(onBattery, 'switch')]).toEqual([true, true])
    const off = play(poweredOffice, toRack, press('ups'))
    expect(['ups', 'strip', 'switch', 'router'].some((id) => runs(off, id))).toBe(false)
  })
})

describe('isSupplied', () => {
  const supplied = (state: GameState, id: string) => isSupplied(state, device(state, id))

  it('goes on behind a power strip', () => {
    const state = createInitialState(poweredOffice)
    expect([supplied(state, 'strip'), supplied(state, 'switch')]).toEqual([true, true])
    const pulled = play(poweredOffice, toRack, pull('j-strip'))
    expect([supplied(pulled, 'strip'), supplied(pulled, 'switch')]).toEqual([false, false])
  })

  it.each([
    ['into itself', cord('p-ups', 'rack', at('ups', '2'), at('ups', 'ac'))],
    ['into the strip that it supplies', power('p-ups', 'rack', at('strip', '1'), at('ups', 'ac'))],
  ])('does not count a UPS that is plugged %s', (_name, cable) => {
    const loose = power('p-switch', 'rack', null, at('switch', 'ac'))
    const state = createInitialState(withCables(poweredOffice, loose, cable))
    expect([supplied(state, 'ups'), light(state, 'ups')]).toEqual([false, 'battery'])
    expect(supplied(state, 'strip')).toBe(true)
  })

  it('is not possible in a circle of strips', () => {
    const circle = withCables(
      poweredOffice,
      cord('j-strip', 'rack', null, null),
      power('p-switch', 'rack', at('strip', '1'), at('strip', 'ac')),
    )

    expect(supplied(createInitialState(circle), 'strip')).toBe(false)
  })
})

describe('switching off without power', () => {
  const port = at('outlet-a', '2')
  const back: Command = { type: 'plugCable', cableId: 'p-pc', end: 0, port }

  it('leaves a computer off when power returns', () => {
    const state = play(poweredOffice, pull('p-pc'), back)
    expect([isSupplied(state, device(state, 'pc-a')), runs(state, 'pc-a')]).toEqual([true, false])
    expect(runs(play(poweredOffice, pull('p-pc'), back, press('pc-a')), 'pc-a')).toBe(true)
  })

  it('leaves a rocker switch in its position', () => {
    const pulled = play(poweredOffice, toRack, pull('j-strip'))
    expect([device(pulled, 'strip').on, runs(pulled, 'strip')]).toEqual([true, false])
    const plug: Command = { type: 'plugCable', cableId: 'j-strip', end: 0, port: at('ups', '2') }
    const again = play(poweredOffice, toRack, pull('j-strip'), plug)
    expect([runs(again, 'strip'), runs(again, 'switch')]).toEqual([true, true])
  })

  it('clears the screen of that computer only', () => {
    const type = (deviceId: string): Command => ({ type: 'runTerminal', deviceId, input: 'help' })
    const typed = play(poweredOffice, type('pc-a'), toRack, type('pc-b'))
    expect(Object.keys(typed.terminals)).toEqual(['pc-a', 'pc-b'])
    const pulled = apply({ ...typed, currentRoomId: 'office' }, pull('p-pc'))
    expect(pulled.ok && Object.keys(pulled.value.terminals)).toEqual(['pc-b'])
  })

  it('applies from the very start of a game', () => {
    const unplugged = withCables(poweredOffice, power('p-pc', 'office', null, at('pc-a', 'ac')))
    expect(device(createInitialState(unplugged), 'pc-a').on).toBe(false)
  })
})

describe('findPowerLight', () => {
  it('tells running, stopped and battery-powered devices apart', () => {
    const state = createInitialState(poweredOffice)

    expect([light(state, 'pc-a'), light(state, 'switch'), light(state, 'ups')]).toEqual([
      'on',
      'on',
      'on',
    ])

    expect(light(play(poweredOffice, toRack, pull('p-switch')), 'switch')).toBe('off')
    expect(light(play(poweredOffice, toRack, pull('p-ups')), 'ups')).toBe('battery')

    expect(light(createInitialState(withDevice(poweredOffice, 'ups', { on: false })), 'ups')).toBe(
      'off',
    )
  })

  it.each(['socket', 'fibre-entry', 'panel', 'outlet-a'])('does not exist on %s', (id) =>
    expect(light(createInitialState(poweredOffice), id)).toBeNull(),
  )
})
