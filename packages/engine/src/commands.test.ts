import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState } from './model.ts'
import { at, office } from './test-support/scenario.ts'

const start = createInitialState(office)

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const inRack = run(start, { type: 'move', roomId: 'rack' })

const cableEnds = (state: GameState, id: string) =>
  state.cables.find((cable) => cable.id === id)?.ends

const refused = (error: string) => ({ ok: false, error })

describe('move', () => {
  it('changes the room', () => expect(inRack.currentRoomId).toBe('rack'))

  it('refuses an unknown room', () =>
    expect(apply(start, { type: 'move', roomId: 'attic' })).toEqual(refused('unknownRoom')))
})

describe('plugCable', () => {
  const plug = (cableId: string, end: 0 | 1, deviceId: string, portId: string): Command => ({
    type: 'plugCable',
    cableId,
    end,
    port: at(deviceId, portId),
  })

  it('plugs either end and leaves the other alone', () => {
    const first = run(inRack, plug('c-spare', 0, 'switch', '4'))
    expect(cableEnds(first, 'c-spare')).toEqual([at('switch', '4'), null])
    const free = run(inRack, { type: 'unplugCable', cableId: 'c-pc-b', end: 0 })
    const second = run(free, plug('c-spare', 1, 'pc-b', 'lan'))
    expect(cableEnds(second, 'c-spare')).toEqual([null, at('pc-b', 'lan')])
  })

  it('does not modify the state it was given', () => {
    run(inRack, plug('c-spare', 0, 'switch', '4'))
    expect(cableEnds(inRack, 'c-spare')).toEqual([null, null])
  })

  it('refuses an occupied port', () =>
    expect(apply(inRack, plug('c-spare', 0, 'switch', '1'))).toEqual(refused('portOccupied')))

  it('refuses an end that is already plugged', () =>
    expect(apply(inRack, plug('c-panel', 1, 'switch', '4'))).toEqual(refused('endAlreadyPlugged')))

  it.each([
    ['a cable in another room', start, plug('c-spare', 0, 'pc-a', 'lan')],
    ['a cable in the wall', inRack, plug('wall', 0, 'switch', '4')],
    ['an unknown cable', inRack, plug('nope', 0, 'switch', '4')],
    ['a device in another room', inRack, plug('c-spare', 0, 'pc-a', 'lan')],
    ['an unknown device', inRack, plug('c-spare', 0, 'nope', 'lan')],
    ['an unknown port', inRack, plug('c-spare', 0, 'switch', '99')],
    ['a concealed port', inRack, plug('c-spare', 0, 'panel', 'back')],
  ])('refuses %s without revealing more', (_name, state, command) =>
    expect(apply(state, command)).toEqual(refused('notHere')),
  )
})

describe('unplugCable', () => {
  it('leaves a loose end', () => {
    const state = run(start, { type: 'unplugCable', cableId: 'c-pc', end: 1 })
    expect(cableEnds(state, 'c-pc')).toEqual([at('pc-a', 'lan'), null])
  })

  it('refuses a loose end', () =>
    expect(apply(inRack, { type: 'unplugCable', cableId: 'c-spare', end: 0 })).toEqual(
      refused('endNotPlugged'),
    ))

  it('refuses a cable in another room', () =>
    expect(apply(start, { type: 'unplugCable', cableId: 'c-panel', end: 0 })).toEqual(
      refused('notHere'),
    ))
})

describe('runTerminal', () => {
  const type = (deviceId: string, input: string): Command => ({
    type: 'runTerminal',
    deviceId,
    input,
  })

  it('keeps the history of each device', () => {
    const state = run(start, type('pc-a', 'help'), type('pc-a', 'foo'))

    expect(state.terminals).toEqual({
      'pc-a': [
        { input: 'help', result: { type: 'help' } },
        { input: 'foo', result: { type: 'unknownCommand', name: 'foo' } },
      ],
    })
  })

  it('refuses a device in another room', () =>
    expect(apply(start, type('pc-b', 'help'))).toEqual(refused('notHere')))

  it('refuses a device without a terminal', () =>
    expect(apply(start, type('socket', 'help'))).toEqual(refused('noTerminal')))

  it('refuses blank input', () =>
    expect(apply(start, type('pc-a', '  '))).toEqual(refused('emptyInput')))
})
