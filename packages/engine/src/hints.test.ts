import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState, type HintLevel } from './model.ts'
import { observe } from './observe.ts'
import { at, office, patch, withCables, withDevice } from './test-support/scenario.ts'

/** The computer is not connected, and its address is wrong as well. */
const broken = withCables(
  withDevice(office, 'pc-a', { network: { ip: '10.0.0.10', prefix: 24 } }),
  patch('c-pc', 'office', null, at('socket', 'front')),
)

const start = createInitialState(broken)

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const ask = (level: HintLevel = 1): Command => ({ type: 'askHint', level })
const hintAfter = (...commands: Command[]) => observe(run(start, ...commands)).hint

const plug: Command = { type: 'plugCable', cableId: 'c-pc', end: 0, port: at('pc-a', 'lan') }
const unplug: Command = { type: 'unplugCable', cableId: 'c-pc', end: 0 }

const configure: Command = {
  type: 'configureNetwork',
  deviceId: 'pc-a',
  automatic: false,
  ip: '192.168.1.10',
  mask: '255.255.255.0',
  gateway: '192.168.1.1',
  preferredDns: '',
  alternateDns: '',
}

describe('the next step', () => {
  it('is only told when the player asks for it', () => {
    expect(hintAfter()).toBeUndefined()
    expect(hintAfter(plug)).toBeUndefined()
    expect(hintAfter(ask())).toEqual({ stepId: 'link', level: 1 })
  })

  it('stays the one that was told until the player asks again', () => {
    expect(hintAfter(ask(), plug)).toEqual({ stepId: 'link', level: 1 })
    expect(hintAfter(ask(), plug, ask())).toEqual({ stepId: 'internet', level: 1 })
  })

  it('is the first one that is not done, in whatever order the player works', () => {
    expect(hintAfter(configure, ask())).toEqual({ stepId: 'link', level: 1 })
    expect(hintAfter(plug, ask())).toEqual({ stepId: 'internet', level: 1 })
  })

  it('comes back when the player undoes it', () =>
    expect(hintAfter(plug, ask(), unplug, ask())).toEqual({ stepId: 'link', level: 1 }))

  it('is done as soon as one of its conditions is true', () => {
    const [link, internet] = office.hints

    const either = {
      ...link!,
      until: [{ type: 'isSound', cableId: 'wall' } as const, ...link!.until],
    }

    const state = createInitialState({ ...broken, hints: [either, internet!] })
    expect(observe(run(state, ask())).hint?.stepId).toBe('internet')
  })

  it('is to close the ticket when everything works, even if a step is not done', () => {
    expect(hintAfter(plug, configure, ask())).toEqual({ stepId: 'solved', level: 1 })

    const other = { id: 'other', until: [{ type: 'isSound', cableId: 'nope' } as const] }
    const state = createInitialState({ ...office, hints: [other] })
    expect(observe(run(state, ask())).hint?.stepId).toBe('solved')
  })

  it('is to close the ticket when there are no steps left', () =>
    expect(observe(run(createInitialState({ ...broken, hints: [] }), ask())).hint?.stepId).toBe(
      'solved',
    ))
})

describe('the second level', () => {
  it('follows the first one', () =>
    expect(hintAfter(ask(), ask(2))).toEqual({ stepId: 'link', level: 2 }))

  it('is told again with the first one, without asking for it', () => {
    expect(hintAfter(ask(), ask(2), ask())).toEqual({ stepId: 'link', level: 2 })

    expect(hintAfter(ask(), ask(2), plug, ask(), unplug, ask())).toEqual({
      stepId: 'link',
      level: 2,
    })
  })

  it('is not told about a step of which the player has not seen the first one', () => {
    expect(hintAfter(ask(2))).toEqual({ stepId: 'link', level: 1 })
    expect(hintAfter(ask(), plug, ask(2))).toEqual({ stepId: 'internet', level: 1 })
  })

  it('does not count twice when the player asks for it twice', () => {
    const once = run(start, ask(), ask(2))
    expect(run(once, ask(2))).toEqual(once)
    expect(once.hintLevels).toEqual({ link: 2 })
  })
})
