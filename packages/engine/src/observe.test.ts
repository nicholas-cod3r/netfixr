import { describe, expect, it } from 'vitest'
import { apply } from './commands.ts'
import { createInitialState, type GameState, type Scenario } from './model.ts'
import { observe } from './observe.ts'
import { at, office, patch, withCables } from './test-support/scenario.ts'

const start = createInitialState(office)

const inRack = (scenario: Scenario): GameState => ({
  ...createInitialState(scenario),
  currentRoomId: 'rack',
})

const port = (state: GameState, deviceId: string, portId: string) =>
  observe(state)
    .devices.find((device) => device.id === deviceId)
    ?.ports.find((item) => item.id === portId)

describe('observe', () => {
  it('shows exactly what is in the room and nothing more', () => {
    expect(observe(start)).toEqual({
      rooms: [{ id: 'office' }, { id: 'rack' }],
      currentRoomId: 'office',
      devices: [
        {
          id: 'pc-a',
          kind: 'workstation',
          label: 'pc-a',
          ports: [{ id: 'lan', label: 'LAN', led: 'light', occupied: true }],
          terminal: [],
        },
        {
          id: 'socket',
          kind: 'wallSocket',
          label: 'W1',
          ports: [{ id: 'front', label: 'W1', led: null, occupied: true }],
        },
      ],
      cables: [{ id: 'c-pc', ends: [at('pc-a', 'lan'), at('socket', 'front')] }],
    })
  })

  it('gives the same view whatever is wrong in another room, as long as nothing shows here', () => {
    const otherUnplugged = withCables(office, patch('c-pc-b', 'rack', at('pc-b', 'lan'), null))
    expect(observe(createInitialState(otherUnplugged))).toEqual(observe(start))
  })

  it('never reveals addresses, uplinks or concealed ports', () => {
    const text = JSON.stringify([observe(start), observe(inRack(office))])

    for (const secret of [
      '192.168',
      'internetUplink',
      'concealed',
      'through',
      '"back"',
      'goals',
      'wall"',
    ]) {
      expect(text).not.toContain(secret)
    }
  })

  it('shows link lights and free ports', () => {
    expect(port(inRack(office), 'switch', '1')).toMatchObject({ led: 'light', occupied: true })
    expect(port(inRack(office), 'switch', '4')).toMatchObject({ led: 'off', occupied: false })
    const loose = withCables(office, patch('c-router', 'rack', at('switch', '2'), null))
    expect(port(inRack(loose), 'switch', '2')).toMatchObject({ led: 'off', occupied: true })
  })

  it('shows what was typed into a terminal', () => {
    const result = apply(start, { type: 'runTerminal', deviceId: 'pc-a', input: 'help' })

    if (!result.ok) {
      throw new Error(result.error)
    }

    expect(observe(result.value).devices[0]?.terminal).toEqual([
      { input: 'help', result: { type: 'help' } },
    ])
  })
})
