import type { VisibleDevice } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import {
  findPortNear,
  isSamePort,
  keepInScene,
  layoutRoom,
  RACK,
  RACK_UNIT,
  SCENE,
  toScenePoint,
} from './layout.ts'

const device = (id: string, kind: VisibleDevice['kind'], ports: number): VisibleDevice => ({
  id,
  kind,
  label: id,
  ports: Array.from({ length: ports }, (_, index) => ({
    id: String(index),
    label: '',
    led: null,
    occupied: false,
  })),
})

const rack = layoutRoom(
  [device('panel', 'patchPanel', 8), device('switch', 'switch', 8), device('router', 'router', 1)],
  false,
)

const furniture = [device('pc', 'workstation', 1), device('socket', 'wallSocket', 1)]
const office = layoutRoom(furniture, false)
const mirrored = layoutRoom(furniture, true)

describe('layoutRoom', () => {
  it('stacks rack devices inside the rack without overlap', () => {
    expect(rack.kind).toBe('rack')

    rack.devices.forEach((item, index) => {
      expect(item.y + item.height).toBeLessThanOrEqual(
        rack.devices[index + 1]?.y ?? RACK.top + RACK.units * RACK_UNIT,
      )
    })
  })

  it('stands the router on the bottom of the rack', () => {
    const [router] = layoutRoom([device('router', 'router', 1)], false).devices
    expect(router!.y + router!.height).toBe(RACK.top + RACK.units * RACK_UNIT)
  })

  it('places everything else side by side in the room', () => {
    const [pc, socket] = office.devices
    expect(office.kind).toBe('office')
    expect(pc!.x + pc!.width).toBeLessThan(socket!.x)
  })

  it('can place the same furniture from the other side', () => {
    const [pc, socket] = mirrored.devices
    expect(socket!.x + socket!.width).toBeLessThan(pc!.x)
  })

  it.each([
    ['rack', rack],
    ['office', office],
    ['mirrored office', mirrored],
  ])('keeps every port of the %s on its device and in the scene', (_name, layout) => {
    for (const port of layout.ports) {
      const owner = layout.devices.find((item) => item.device.id === port.ref.deviceId)!
      expect(port.x).toBeGreaterThan(owner.x)
      expect(port.x).toBeLessThan(Math.min(owner.x + owner.width, SCENE.width))
      expect(port.y).toBeGreaterThan(owner.y)
      expect(port.y).toBeLessThan(owner.y + owner.height)
    }
  })
})

describe('toScenePoint', () => {
  const corner = { x: 0, y: SCENE.top }
  const middle = { x: SCENE.width / 2, y: SCENE.top + SCENE.height / 2 }

  it('starts at the corner of a box that fits exactly', () =>
    expect(
      toScenePoint(new DOMRect(10, 20, SCENE.width / 2, SCENE.height / 2), { x: 10, y: 20 }),
    ).toEqual(corner))

  it.each([
    ['wide', new DOMRect(0, 0, SCENE.width + 200, SCENE.height), { x: 100, y: 0 }],
    ['tall', new DOMRect(0, 0, SCENE.width, SCENE.height + 200), { x: 0, y: 100 }],
  ])('leaves equal margins in a %s box', (_name, box, start) => {
    expect(toScenePoint(box, start)).toEqual(corner)
    expect(toScenePoint(box, { x: box.width / 2, y: box.height / 2 })).toEqual(middle)
  })
})

describe('keepInScene', () => {
  it('leaves a point inside the room alone', () =>
    expect(keepInScene({ x: 300, y: 200 })).toEqual({ x: 300, y: 200 }))

  it('brings a point outside back within reach', () => {
    const [topLeft, bottomRight] = [
      keepInScene({ x: -500, y: -500 }),
      keepInScene({ x: 5000, y: 5000 }),
    ]

    expect(Math.min(topLeft.x, topLeft.y)).toBeGreaterThan(0)
    expect(bottomRight.x).toBeLessThan(SCENE.width)
    expect(bottomRight.y).toBeLessThan(SCENE.top + SCENE.height)
  })
})

describe('findPortNear', () => {
  const [first, second] = rack.ports

  it('snaps to the port under the pointer', () => {
    expect(findPortNear(rack, { x: second!.x + 5, y: second!.y - 5 })).toEqual(second)
    expect(findPortNear(rack, first!)).toEqual(first)
  })

  it('finds nothing far from any port', () => expect(findPortNear(rack, { x: 0, y: 0 })).toBeNull())
})

describe('isSamePort', () => {
  const port = { deviceId: 'a', portId: '1' }

  it.each([
    [port, { ...port }, true],
    [port, { ...port, portId: '2' }, false],
    [port, { ...port, deviceId: 'b' }, false],
    [port, null, false],
    [null, null, true],
  ])('%j and %j: %s', (a, b, expected) => expect(isSamePort(a, b)).toBe(expected))
})
