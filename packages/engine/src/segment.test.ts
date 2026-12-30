import { describe, expect, it } from 'vitest'
import { createInitialState, type Device, type Scenario } from './model.ts'
import { findLink, findSegment } from './segment.ts'
import {
  at,
  office,
  patch,
  poweredOffice,
  tester,
  withCables,
  withDevice,
} from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const segmentOf = (scenario: Scenario, deviceId: string): string[] => {
  const state = createInitialState(scenario)
  return findSegment(state, findDevice(state, deviceId) as Device)
    .map((device) => device.id)
    .sort()
}

describe('findLink', () => {
  const link = (scenario: Scenario, deviceId: string, portId: string) =>
    findLink(createInitialState(scenario), at(deviceId, portId))

  it('is the far end of the line', () =>
    expect(link(office, 'pc-a', 'lan')).toEqual(at('switch', '1')))

  it('needs a cable', () => expect(link(office, 'switch', '4')).toBeNull())

  it('needs both devices to be running', () => {
    const off = withDevice(office, 'pc-a', { on: false })
    expect([link(off, 'pc-a', 'lan'), link(off, 'switch', '1')]).toEqual([null, null])
  })

  it('does not go through a power cable', () =>
    expect(link(poweredOffice, 'pc-a', 'ac')).toBeNull())

  it.each([
    [1, false],
    [2, false],
    [3, false],
    [4, true],
    [5, true],
    [6, false],
    [7, true],
    [8, true],
  ])('with wire %i broken in the wall: %s', (wire, works) => {
    const wall = office.cables.find((cable) => cable.id === 'wall')!
    const broken = withCables(office, { ...wall, brokenWires: [wire] })
    expect(link(broken, 'pc-a', 'lan') !== null).toBe(works)
  })

  it('does not come up with a cable tester', () => {
    const testing = withCables(
      { ...office, devices: [...office.devices, tester('testerMain', 'rack')] },
      patch('c-spare', 'rack', at('testerMain', 'rj45'), at('switch', '4')),
    )

    expect([link(testing, 'switch', '4'), link(testing, 'testerMain', 'rj45')]).toEqual([
      null,
      null,
    ])
  })

  it('needs both devices to exist', () => {
    const toNowhere = withCables(office, patch('c-spare', 'rack', at('x', '1'), at('switch', '4')))
    expect([link(toNowhere, 'x', '1'), link(toNowhere, 'switch', '4')]).toEqual([null, null])
  })
})

describe('findSegment', () => {
  it('contains everything behind the switch, but not the device itself', () => {
    expect(segmentOf(office, 'pc-a')).toEqual(['pc-b', 'router', 'switch'])
  })

  it('is the same with electricity', () =>
    expect(segmentOf(poweredOffice, 'pc-a')).toEqual(['pc-b', 'router', 'switch']))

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

  it('ends at a switch that is not running', () =>
    expect(segmentOf(withDevice(office, 'switch', { on: false }), 'pc-a')).toEqual([]))
})
