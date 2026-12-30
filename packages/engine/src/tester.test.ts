import { describe, expect, it } from 'vitest'
import { createInitialState, type Scenario } from './model.ts'
import { at, office, patch, tester, withCables } from './test-support/scenario.ts'
import { findLamps, isTester, type Tester } from './tester.ts'
import { findDevice } from './topology.ts'

const [main, remote] = [tester('testerMain', 'office'), tester('testerRemote', 'rack')]

/** The line of pc-a, with the tester at both ends instead of the computer and the switch. */
const testing = withCables(
  { ...office, devices: [...office.devices, main, remote] },
  patch('c-pc', 'office', at('testerMain', 'rj45'), at('socket', 'front')),
  patch('c-panel', 'rack', at('panel', 'front'), at('testerRemote', 'rj45')),
)

/** The numbers of the lamps that are lit, on both halves. */
const lit = (scenario: Scenario): number[][] => {
  const state = createInitialState(scenario)

  return ['testerMain', 'testerRemote'].map((id) =>
    findLamps(state, findDevice(state, id) as Tester).flatMap((on, index) =>
      on ? [index + 1] : [],
    ),
  )
}

const breakWires = (scenario: Scenario, id: string, ...brokenWires: number[]): Scenario =>
  withCables(scenario, { ...scenario.cables.find((cable) => cable.id === id)!, brokenWires })

describe('isTester', () => {
  it('is true for both halves only', () => {
    expect([main, remote, office.devices[0]!].map(isTester)).toEqual([true, true, false])
  })
})

describe('findLamps', () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8]

  it('lights every lamp on both halves when the line is sound', () =>
    expect(lit(testing)).toEqual([all, all]))

  it('leaves the lamps of broken wires dark, wherever on the line they are broken', () => {
    const broken = breakWires(breakWires(testing, 'wall', 3), 'c-panel', 3, 8)

    expect(lit(broken)).toEqual([
      [1, 2, 4, 5, 6, 7],
      [1, 2, 4, 5, 6, 7],
    ])
  })

  it('lights nothing without the other half at the far end', () => {
    const loose = withCables(testing, patch('c-panel', 'rack', at('panel', 'front'), null))

    const switched = withCables(
      testing,
      office.cables.find((cable) => cable.id === 'c-panel')!,
    )

    expect(lit(loose)).toEqual([[], []])
    expect(lit(switched)).toEqual([[], []])
  })
})
