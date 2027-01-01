import type { Connector, ToolKind, VisibleDevice } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import {
  findPortNear,
  isSamePort,
  keepInScene,
  keepToolInScene,
  layoutRoom,
  RACK,
  RACK_UNIT,
  SCENE,
  toScenePoint,
  type PlacedDevice,
  type Point,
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
  device('router', 'router', 'rj45', 'rj45', 'inlet'),
  device('fibre', 'fibreEntry', 'captive'),
  device('ont', 'ont', 'rj45', 'sc', 'inlet'),
  device('ups', 'ups', 'inlet', 'c13', 'c13', 'c13', 'c13'),
  device('strip', 'powerStrip', 'captive', ...Array.from({ length: 6 }, (): Connector => 'schuko')),
  device('outlet', 'powerOutlet', 'schuko', 'schuko'),
]

const rack = layoutRoom(equipment, 'left')
const rear = layoutRoom(equipment, 'left', 'rear')

const furniture = [
  device('pc', 'workstation', 'rj45', 'inlet'),
  device('socket', 'wallSocket', 'rj45'),
  device('outlet', 'powerOutlet', 'schuko', 'schuko'),
]

const office = layoutRoom(furniture, 'left')

const twice = [
  device('pc', 'workstation', 'rj45', 'inlet'),
  device('double', 'wallSocket', 'rj45', 'rj45'),
  device('outlet', 'powerOutlet', 'schuko', 'schuko'),
  device('pc-2', 'workstation', 'rj45', 'inlet'),
  device('single', 'wallSocket', 'rj45'),
]

const shared = layoutRoom(twice, 'bothSides')
const centred = layoutRoom(furniture, 'centre')

describe('layoutRoom', () => {
  it.each([
    ['front', rack],
    ['rear', rear],
  ])('stacks rack devices without overlap at the %s', (_name, layout) => {
    expect(layout.kind).toBe('rack')

    const stack = layout.devices
      .filter(({ device: { kind } }) => !['powerOutlet', 'fibreEntry', 'ont'].includes(kind))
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
    const [alone] = layoutRoom([device('router', 'router', 'rj45')], 'left').devices
    expect(alone!.y + alone!.height).toBe(RACK.top + RACK.units * RACK_UNIT)
  })

  it('shows network ports at the front and everything about power at the rear', () => {
    const connectors = (layout: typeof rack) =>
      new Set(layout.ports.map((item) => item.port.connector))

    expect([...connectors(rack)]).toEqual(['rj45', 'captive', 'sc'])
    expect([...connectors(rear)].sort()).toEqual(['c13', 'captive', 'inlet', 'schuko'])

    expect(rack.devices.map((item) => item.device.id)).toEqual([
      'panel',
      'switch',
      'router',
      'fibre',
      'ont',
      'ups',
    ])

    // Only the optical cable is missing there.
    expect(rear.devices).toHaveLength(equipment.length - 1)
  })

  it('places everything else side by side in the room', () => {
    expect(office.kind).toBe('office')

    office.devices.slice(1).forEach((item, index) => {
      const previous = office.devices[index]!
      expect(previous.x + previous.width).toBeLessThan(item.x)
    })
  })

  it('puts the printer on the cabinet, whatever else there is', () => {
    const printer = device('printer', 'printer', 'rj45', 'inlet')

    const places = [[printer, ...furniture], [printer]].map(
      (visible) => layoutRoom(visible, 'left').devices[0]!,
    )

    expect(places[0]).toEqual(places[1])
    expect(layoutRoom([printer, ...furniture], 'left').devices.slice(1)).toEqual(office.devices)
  })

  it('can place two desks, with the sockets in between', () => {
    const [pc, socket, outlet, otherPc, otherSocket] = shared.devices

    for (const item of [socket!, outlet!, otherSocket!]) {
      expect(item.x).toBeGreaterThan(pc!.x + pc!.width)
      expect(item.x + item.width).toBeLessThan(otherPc!.x)
    }

    expect([pc!.mirrored, otherPc!.mirrored]).toEqual([false, true])
  })

  it('has no place for a third desk', () => {
    const third = device('pc-3', 'workstation', 'rj45', 'inlet')
    expect(() => layoutRoom([...twice, third], 'bothSides')).toThrow('pc-3')
  })

  it('makes a wall socket with a single jack narrower, with the jack in the middle', () => {
    const [, double, , , single] = shared.devices
    expect(single!.width).toBeLessThan(double!.width)
    expect(single!.ports[0]!.x).toBe(single!.x + single!.width / 2)
  })

  it('draws what is on the wall of an office smaller, all of it equally high', () => {
    const atRack = rear.devices.find(({ device: { kind } }) => kind === 'powerOutlet')!
    const [, socket, outlet] = office.devices
    expect(atRack.scale).toBe(1)
    expect(outlet!.width).toBeLessThan(atRack.width)
    expect([socket!.y, socket!.height]).toEqual([outlet!.y, outlet!.height])

    for (const item of [socket!, outlet!]) {
      expect(item.scale).toBeLessThan(1)
      expect(item.ports.map(({ scale }) => scale)).toEqual(item.ports.map(() => item.scale))
    }
  })

  it('can place the desk in the middle', () => {
    const [pc, socket] = centred.devices
    expect(pc!.x + pc!.width / 2).toBe(SCENE.width / 2)
    expect(socket!.x).toBeGreaterThan(pc!.x + pc!.width)
  })

  it.each([
    ['rack', rack],
    ['rear of the rack', rear],
    ['office', office],
    ['office with two desks', shared],
    ['office with the desk in the middle', centred],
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
    ['office with two desks', shared],
    ['office with the desk in the middle', centred],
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

    expect(topLeft.x).toBeGreaterThan(0)
    expect(topLeft.y).toBeGreaterThan(SCENE.top)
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

describe('tools', () => {
  const tools = [
    device('main', 'testerMain', 'rj45'),
    device('remote', 'testerRemote', 'rj45'),
    device('laptop', 'laptop', 'rj45'),
  ]

  const isTool = ({ device }: PlacedDevice) => tools.includes(device)

  const overlap = (a: PlacedDevice, b: PlacedDevice): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

  it.each([
    ['an office', layoutRoom([...furniture, ...tools], 'left'), office],
    ['an office with two desks', layoutRoom([...tools, ...twice], 'bothSides'), shared],
    [
      'an office with the desk in the middle',
      layoutRoom([...furniture, ...tools], 'centre'),
      centred,
    ],
    ['front of a rack', layoutRoom([...tools, ...equipment], 'left'), rack],
    ['rear of a rack', layoutRoom([...tools, ...equipment], 'left', 'rear'), rear],
  ])('stand apart in %s and leave everything else in its place', (_name, layout, before) => {
    const placed = layout.devices.filter(isTool)
    expect(layout.devices.filter((item) => !isTool(item))).toEqual(before.devices)

    expect(placed).toHaveLength(tools.length)

    for (const tool of placed) {
      expect(keepToolInScene(tool.device.kind as ToolKind, tool)).toEqual({ x: tool.x, y: tool.y })
      expect(placed.filter((other) => other !== tool && overlap(tool, other))).toEqual([])

      const covered = before.ports.filter(
        ({ x, y }) =>
          x > tool.x - 17 &&
          x < tool.x + tool.width + 17 &&
          y > tool.y - 18 &&
          y < tool.y + tool.height + 18,
      )

      expect(covered).toEqual([])
    }
  })

  it.each([
    ['an office', furniture],
    ['a rack', equipment],
  ])('stay where the player has put them in %s', (_name, others) => {
    const layout = layoutRoom([...others, ...tools], 'left', 'front', { remote: { x: 20, y: 30 } })
    const remote = layout.devices.find(({ device: { id } }) => id === 'remote')!
    expect([remote.x, remote.y]).toEqual([20, 30])
    expect(remote.ports[0]!.x).toBeGreaterThan(20)
  })

  it('cannot leave the scene', () => {
    const [topLeft, bottomRight] = [-500, 5000].map((far) =>
      keepToolInScene('testerMain', { x: far, y: far }),
    ) as [Point, Point]

    expect(topLeft).toEqual({ x: 0, y: 0 })
    expect(bottomRight.x).toBeLessThan(SCENE.width - 100)
    expect(bottomRight.y).toBeLessThan(SCENE.top + SCENE.height - 40)
  })

  it('are at the same place, with their ports, when the rack is turned around', () => {
    const [front, back] = (['front', 'rear'] as const).map((side) =>
      layoutRoom([...equipment, ...tools], 'left', side).devices.filter(isTool),
    )

    expect(back).toEqual(front)
    const { ports } = layoutRoom([...equipment, ...tools], 'left', 'rear')
    expect(ports.filter(({ port }) => port.connector === 'rj45')).toHaveLength(tools.length)
  })
})

describe('findPortNear', () => {
  const [first, second] = rack.ports

  it('snaps to the port under the pointer', () => {
    expect(findPortNear(rack, { x: second!.x + 5, y: second!.y - 5 })).toEqual(second)
    expect(findPortNear(rack, first!)).toEqual(first)
  })

  it('prefers the closest port to the first one', () => {
    const between = { x: first!.x + 15, y: first!.y }
    const near = { ...rack, ports: [first!, { ...second!, x: between.x + 5 }] }
    expect(findPortNear(near, between)).toEqual(near.ports[1])

    expect(findPortNear({ ...near, ports: near.ports.toReversed() }, between)).toEqual(
      near.ports[1],
    )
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
