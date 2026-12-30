import { describe, expect, it } from 'vitest'
import { createInitialState, type Scenario } from './model.ts'
import { at, office, patch, withCables } from './test-support/scenario.ts'
import { findCableAt, findPeer, samePort, traceLine } from './topology.ts'

describe('samePort', () => {
  it('needs the same device and the same port', () => {
    expect(samePort(at('a', '1'), at('a', '1'))).toBe(true)
    expect(samePort(at('a', '1'), at('a', '2'))).toBe(false)
    expect(samePort(at('a', '1'), at('b', '1'))).toBe(false)
  })

  it('never matches a loose end', () => {
    expect(samePort(null, at('a', '1'))).toBe(false)
    expect(samePort(at('a', '1'), null)).toBe(false)
    expect(samePort(null, null)).toBe(false)
  })
})

describe('findCableAt', () => {
  it('finds the cable in a port, or nothing in a free one', () => {
    const state = createInitialState(office)
    expect(findCableAt(state, at('switch', '1'))?.id).toBe('c-panel')
    expect(findCableAt(state, at('switch', '4'))).toBeUndefined()
  })
})

describe('findPeer', () => {
  const peer = (scenario: Scenario, deviceId: string, portId: string) =>
    findPeer(createInitialState(scenario), at(deviceId, portId))

  it('follows the wire through socket, wall and panel, in both directions', () => {
    expect(peer(office, 'pc-a', 'lan')).toEqual(at('switch', '1'))
    expect(peer(office, 'switch', '1')).toEqual(at('pc-a', 'lan'))
  })

  it('finds nothing without a cable', () => expect(peer(office, 'switch', '4')).toBeNull())

  it('finds nothing at the loose end of a cable', () => {
    expect(
      peer(withCables(office, patch('c-pc', 'office', at('pc-a', 'lan'), null)), 'pc-a', 'lan'),
    ).toBeNull()
  })

  it('finds nothing when the line is interrupted behind the panel', () => {
    expect(
      peer(withCables(office, patch('c-panel', 'rack', null, at('switch', '1'))), 'pc-a', 'lan'),
    ).toBeNull()
  })
})

describe('traceLine', () => {
  it('collects the broken wires of every cable on the way', () => {
    const wall = office.cables.find((cable) => cable.id === 'wall')!

    const damaged = withCables(
      office,
      { ...wall, brokenWires: [3, 4] },
      { ...patch('c-panel', 'rack', at('panel', 'front'), at('switch', '1')), brokenWires: [8] },
    )

    expect(traceLine(createInitialState(damaged), at('pc-a', 'lan'))).toEqual({
      far: at('switch', '1'),
      brokenWires: [3, 4, 8],
    })
  })
})
