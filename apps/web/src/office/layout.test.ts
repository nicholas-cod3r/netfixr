import type { Connector, VisibleDevice } from '@netfixr/engine'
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

const device = (
  id: string,
  kind: VisibleDevice['kind'],
  ...connectors: Connector[]
): VisibleDevice => ({
  id,
  kind,
  label: id,
  powerLight: null,
  powerButton: false,
  rocker: null,
  ports: connectors.map((connector, index) => ({
    id: String(index),
    label: '',
    connector,
    led: null,
    occupied: false,
  })),
})

const eight = Array.from({ length: 8 }, (): Connector => 'rj45')

const equipment = [
  device('panel', 'patchPanel', ...eight),
  device('switch', 'switch', ...eight, 'inlet'),
  device('router', 'router', 'rj45', 'inlet'),
  device('ups', 'ups', 'inlet', 'c13', 'c13', 'c13', 'c13'),
  device('strip', 'powerStrip', 'captive', ...Array.from({ length: 6 }, (): Connector => 'schuko')),
  device('outlet', 'powerOutlet', 'schuko', 'schuko'),
]

const rack = layoutRoom(equipment, false)
const rear = layoutRoom(equipment, false, 'rear')

const furniture = [
  device('pc', 'workstation', 'rj45', 'inlet'),
  device('socket', 'wallSocket', 'rj45'),
  device('outlet', 'powerOutlet', 'schuko', 'schuko'),
]

const office = layoutRoom(furniture, false)
const mirrored = layoutRoom(furniture, true)

describe('layoutRoom', () => {
  it.each([
    ['front', rack],
    ['rear', rear],
  ])('stacks rack devices without overlap at the %s', (_name, layout) => {
    expect(layout.kind).toBe('rack')

    const stack = layout.devices
      .filter((item) => item.device.kind !== 'powerOutlet')
      .sort((a, b) => a.y - b.y)

    stack.forEach((item, index) => {
      expect(item.y + item.height).toBeLessThanOrEqual(
        stack[index + 1]?.y ?? RACK.top + RACK.units * RACK_UNIT,
      )
    })
  })

  it('stands the router on the UPS, or on the bottom of the rack', () => {
    const [router, ups] = ['router', 'ups'].map((id) =>
      rack.devices.find((item) => item.device.id === id),
    )

    expect(router!.y + router!.height).toBe(ups!.y)
    const [alone] = layoutRoom([device('router', 'router', 'rj45')], false).devices
    expect(alone!.y + alone!.height).toBe(RACK.top + RACK.units * RACK_UNIT)
  })

  it('shows network ports at the front and everything about power at the rear', () => {
    const connectors = (layout: typeof rack) =>
      new Set(layout.ports.map((item) => item.port.connector))

    expect([...connectors(rack)]).toEqual(['rj45'])
    expect([...connectors(rear)].sort()).toEqual(['c13', 'captive', 'inlet', 'schuko'])
    expect(rack.devices.map((item) => item.device.id)).toEqual(['panel', 'switch', 'router', 'ups'])
    expect(rear.devices).toHaveLength(equipment.length)
  })

  it('places everything else side by side in the room', () => {
    expect(office.kind).toBe('office')

    office.devices.slice(1).forEach((item, index) => {
      const previous = office.devices[index]!
      expect(previous.x + previous.width).toBeLessThan(item.x)
    })
  })

  it('can place the same furniture from the other side', () => {
    const [pc, socket] = mirrored.devices
    expect(socket!.x + socket!.width).toBeLessThan(pc!.x)
  })

  it.each([
    ['rack', rack],
    ['rear of the rack', rear],
    ['office', office],
    ['mirrored office', mirrored],
  ])('keeps the ports of the %s far enough from each other to aim at', (_name, { ports }) => {
    for (const [index, port] of ports.entries()) {
      for (const other of ports.slice(index + 1)) {
        expect(Math.hypot(port.x - other.x, port.y - other.y)).toBeGreaterThan(40)
      }
    }
  })

  it.each([
    ['rack', rack],
    ['rear of the rack', rear],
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

it('keeps the outlets of the UPS clear of the cable that comes down from the power strip', () => {
  const xOf = (connector: Connector) =>
    rear.ports.filter(({ port }) => port.connector === connector).map(({ x }) => x)

  // Ports closer than this get a cable that bows sideways, behind the plug itself.
  expect(xOf('captive')[0]! - Math.max(...xOf('c13'))).toBeGreaterThanOrEqual(100)
})

describe('findPortNear', () => {
  const [first, second] = rack.ports

  it('snaps to the port under the pointer', () => {
    expect(findPortNear(rack, { x: second!.x + 5, y: second!.y - 5 })).toEqual(second)
    expect(findPortNear(rack, first!)).toEqual(first)
  })

  it('does not find the place of a built-in cable', () => {
    const gland = rear.ports.find((item) => item.port.connector === 'captive')!
    expect(findPortNear(rear, gland)).toBeNull()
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
