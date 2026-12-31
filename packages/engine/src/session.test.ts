import { describe, expect, it } from 'vitest'
import type { Command } from './commands.ts'
import { isSolved } from './evaluate.ts'
import { createInitialState, type Goal } from './model.ts'
import { observe } from './observe.ts'
import { createLocalSession, ENGINE_VERSION, replay } from './session.ts'
import { at, office, patch, withCables, withDevice } from './test-support/scenario.ts'

const broken = withCables(office, patch('c-panel', 'rack', at('panel', 'front'), null))

const solution: Command[] = [
  { type: 'move', roomId: 'rack' },
  { type: 'plugCable', cableId: 'c-panel', end: 1, port: at('switch', '4') },
]

describe('isSolved', () => {
  const goal = (deviceId: string, target: string): Goal => ({ type: 'canReach', deviceId, target })
  const state = createInitialState(office)

  it('needs every goal', () => {
    expect(isSolved(state, [goal('pc-a', '8.8.8.8'), goal('pc-b', '192.168.1.1')])).toBe(true)
    expect(isSolved(state, [goal('pc-a', '8.8.8.8'), goal('pc-b', '192.168.1.99')])).toBe(false)
  })

  it('is not met by a computer that has taken the address of the internet', () => {
    const self = withDevice(office, 'pc-a', { network: { ip: '8.8.8.8', prefix: 24 } })
    expect(isSolved(createInitialState(self), [goal('pc-a', '8.8.8.8')])).toBe(false)
    expect(isSolved(state, [goal('pc-a', '192.168.1.10')])).toBe(true)
  })

  it('can name the target, which then has to be found too', () => {
    const lost = withDevice(office, 'pc-a', {
      network: { ip: '192.168.1.10', prefix: 24, gateway: '192.168.1.1', dns: [] },
    })

    expect(isSolved(state, [goal('pc-a', 'www.example.com')])).toBe(true)
    expect(isSolved(createInitialState(lost), [goal('pc-a', 'www.example.com')])).toBe(false)
    expect(isSolved(createInitialState(lost), [goal('pc-a', '8.8.8.8')])).toBe(true)
  })

  it('can ask only for a running device, whatever it can reach', () => {
    const running: Goal = { type: 'isRunning', deviceId: 'pc-a' }
    const offline = withDevice(office, 'pc-a', { network: undefined })
    const off = withDevice(office, 'pc-a', { on: false })
    expect(isSolved(createInitialState(offline), [running])).toBe(true)
    expect(isSolved(createInitialState(off), [running])).toBe(false)
    expect(isSolved(state, [{ ...running, deviceId: 'nope' }])).toBe(false)
  })

  it('is not met by an unknown device or an unknown name', () => {
    expect(isSolved(state, [goal('nope', '8.8.8.8')])).toBe(false)
    expect(isSolved(state, [goal('pc-a', 'nope')])).toBe(false)
  })
})

describe('local session', () => {
  it('can be played from broken to solved', async () => {
    const session = createLocalSession(broken, 7)
    expect(await session.check()).toEqual({ solved: false })

    for (const command of solution) {
      expect((await session.dispatch(command)).error).toBeUndefined()
    }

    expect(await session.check()).toEqual({ solved: true })
  })

  it('reports a refused command and does not log it', async () => {
    const session = createLocalSession(broken, 7)
    const before = await session.view()

    expect(await session.dispatch({ type: 'move', roomId: 'attic' })).toEqual({
      view: before,
      error: 'unknownRoom',
    })

    expect((await session.save()).log).toEqual([])
  })

  it('saves what is needed to repeat the game', async () => {
    const session = createLocalSession(broken, 7)

    for (const command of solution) {
      await session.dispatch(command)
    }

    expect(await session.save()).toEqual({
      engineVersion: ENGINE_VERSION,
      scenarioId: 'office',
      scenarioVersion: 3,
      officeVersion: 5,
      seed: 7,
      log: solution,
    })
  })

  it('hands out a save that later moves do not change', async () => {
    const session = createLocalSession(broken, 7)
    const save = await session.save()
    await session.dispatch({ type: 'move', roomId: 'rack' })
    expect(save.log).toEqual([])
  })
})

describe('replay', () => {
  const save = {
    engineVersion: ENGINE_VERSION,
    scenarioId: 'office',
    scenarioVersion: 3,
    officeVersion: 5,
    seed: 7,
    log: solution,
  }

  it('leads to the same state every time', async () => {
    const session = createLocalSession(broken, 7)

    for (const command of solution) {
      await session.dispatch(command)
    }

    const first = replay(broken, save)
    expect(first).toEqual(replay(broken, save))

    if (!first.ok) {
      throw new Error(first.error.type)
    }

    expect(observe(first.value)).toEqual(await session.view())
    expect(isSolved(first.value, broken.goals)).toBe(true)
  })

  it.each([
    ['another engine', { engineVersion: ENGINE_VERSION + 1 }, 'engineMismatch'],
    ['another scenario', { scenarioId: 'other' }, 'scenarioMismatch'],
    ['another scenario version', { scenarioVersion: 4 }, 'scenarioMismatch'],
    ['another office version', { officeVersion: 6 }, 'scenarioMismatch'],
  ])('refuses a save from %s', (_name, change, type) =>
    expect(replay(broken, { ...save, ...change })).toEqual({ ok: false, error: { type } }),
  )

  it('refuses a forged log and tells where it breaks', () => {
    const forged = { ...save, log: [...solution, ...solution] }

    expect(replay(broken, forged)).toEqual({
      ok: false,
      error: { type: 'invalidCommand', index: 3, reason: 'endAlreadyPlugged' },
    })
  })
})
