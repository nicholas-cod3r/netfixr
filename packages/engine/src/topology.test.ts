import { describe, expect, it } from 'vitest'
import { createInitialState, type Device, type Scenario } from './model.ts'
import { at, office, patch, withCables } from './test-support/scenario.ts'
import { findCableAt, findDevice, findPeer, findSegment, samePort } from './topology.ts'

const segmentOf = (scenario: Scenario, deviceId: string): string[] => {
  const state = createInitialState(scenario)
  return findSegment(state, findDevice(state, deviceId) as Device)
    .map((device) => device.id)
    .sort()
}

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

describe('findSegment', () => {
  it('contains everything behind the switch, but not the device itself', () => {
    expect(segmentOf(office, 'pc-a')).toEqual(['pc-b', 'router', 'switch'])
  })

  it('is empty for a disconnected device', () => {
    expect(segmentOf(withCables(office, patch('c-pc', 'office', null, null)), 'pc-a')).toEqual([])
  })

  it('does not pass through devices other than switches', () => {
    const lan2 = { id: 'lan2', label: 'LAN2' }

    const chained: Scenario = {
      ...withCables(office, patch('c-pc-b', 'rack', at('pc-b', 'lan'), at('router', 'lan2'))),
      devices: office.devices.map((device) =>
        device.id === 'router' ? { ...device, ports: [...device.ports, lan2] } : device,
      ),
    }

    expect(segmentOf(chained, 'pc-a')).toEqual(['router', 'switch'])
  })

  it('survives a cable that loops back into the same switch', () => {
    const looped = withCables(office, patch('c-pc-b', 'rack', at('switch', '3'), at('switch', '4')))
    expect(segmentOf(looped, 'pc-a')).toEqual(['router', 'switch'])
  })
})
