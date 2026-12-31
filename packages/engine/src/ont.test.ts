import { describe, expect, it } from 'vitest'
import { parseIp } from './address.ts'
import { apply, type Command } from './commands.ts'
import { createInitialState, type Device, type GameState, type WaitingOnt } from './model.ts'
import { ping } from './network.ts'
import { observe } from './observe.ts'
import { at, poweredOffice } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const start = createInitialState({ ...poweredOffice, startRoomId: 'rack' })

const play = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(result.error)
    }

    return result.value
  }, state)

const pull = (cableId: string): Command => ({ type: 'unplugCable', cableId, end: 1 })

const plug = (cableId: string, portId: string): Command => ({
  type: 'plugCable',
  cableId,
  end: 1,
  port: at('ont', portId),
})

const [pullFibre, plugFibre] = [pull('c-fibre'), plug('c-fibre', 'pon')]
const [pullPower, plugPower] = [pull('p-ont'), plug('p-ont', 'ac')]

const finish = (phase: WaitingOnt['phase']): Command => ({
  type: 'advanceOnt',
  deviceId: 'ont',
  phase,
})

const phaseOf = (state: GameState) => state.onts['ont']

const hasInternet = (state: GameState): boolean =>
  ping(state, findDevice(state, 'pc-b') as Device, parseIp('8.8.8.8') as number) === 'reply'

describe('an ONT', () => {
  it('is online from the beginning when nothing is wrong', () => {
    expect([phaseOf(start), hasInternet(start)]).toEqual(['online', true])
    expect(observe(start).waiting).toEqual([])
  })

  it('has to register again after the optical cable was pulled out', () => {
    const lost = play(start, pullFibre)
    expect([phaseOf(lost), hasInternet(lost)]).toEqual(['lost', false])
    expect(observe(lost).waiting).toEqual([])
    const back = play(lost, plugFibre)
    expect([phaseOf(back), hasInternet(back)]).toEqual(['registering', false])
    const ready = play(back, finish('registering'))
    expect([phaseOf(ready), hasInternet(ready)]).toEqual(['online', true])
  })

  it('starts up before it registers when it gets power', () => {
    const dark = play(start, pullPower)
    expect([phaseOf(dark), hasInternet(dark)]).toEqual([undefined, false])
    const starting = play(dark, plugPower)
    expect([phaseOf(starting), hasInternet(starting)]).toEqual(['starting', false])
    const registering = play(starting, finish('starting'))
    expect([phaseOf(registering), hasInternet(registering)]).toEqual(['registering', false])
    expect(hasInternet(play(registering, finish('registering')))).toBe(true)
  })

  it('notices only after it has started up that there is no signal', () => {
    const starting = play(start, pullFibre, pullPower, plugPower)
    expect(phaseOf(starting)).toBe('starting')
    expect(phaseOf(play(starting, finish('starting')))).toBe('lost')
    expect(phaseOf(play(starting, plugFibre, finish('starting')))).toBe('registering')
  })

  it('gets on in whichever room the player is', () => {
    const away = play(start, pullFibre, plugFibre, { type: 'move', roomId: 'office' })
    expect(observe(away).waiting).toEqual([{ deviceId: 'ont', phase: 'registering' }])
    expect(phaseOf(play(away, finish('registering')))).toBe('online')
  })

  it.each<[string, Command[], WaitingOnt['phase']]>([
    ['it is online', [], 'registering'],
    ['the cable was pulled out meanwhile', [pullFibre], 'registering'],
    ['it is still starting up', [pullPower, plugPower], 'registering'],
    ['it has no power', [pullPower], 'starting'],
  ])('does not get on when %s', (_name, commands, phase) =>
    expect(apply(play(start, ...commands), finish(phase))).toEqual({
      ok: false,
      error: 'nothingHappens',
    }),
  )
})
