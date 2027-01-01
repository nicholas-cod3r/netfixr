import type { CableEnd, VisibleCable } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { FLOOR_Y, keepInScene, RACK_FRAME, SCENE, type RoomLayout } from '../office/layout.ts'
import { hangBelow, isSamePlug, numberOf, placePlugs, planMove } from './cabling.ts'

const p1 = { deviceId: 'switch', portId: '1' }
const p2 = { deviceId: 'switch', portId: '2' }

const cable = (a: CableEnd, b: CableEnd, kind: VisibleCable['kind'] = 'patch'): VisibleCable => ({
  id: 'c',
  kind,
  ends: [a, b],
})

const placed = (ref: typeof p1, x: number) => ({
  ref,
  x,
  y: 100,
  deviceLabel: 'SW',
  deviceKind: 'switch' as const,
  scale: 1,
  port: {
    id: ref.portId,
    label: ref.portId,
    connector: 'rj45' as const,
    led: null,
    occupied: false,
  },
})

const layout: RoomLayout = { kind: 'rack', devices: [], ports: [placed(p1, 100), placed(p2, 200)] }

describe('isSamePlug', () => {
  it('needs the same cable and the same end', () => {
    const plug = { cableId: 'c', end: 0 } as const
    expect(isSamePlug(plug, plug)).toBe(true)
    expect(isSamePlug({ ...plug, end: 1 }, plug)).toBe(false)
    expect(isSamePlug({ ...plug, cableId: 'd' }, plug)).toBe(false)
    expect(isSamePlug(null, plug)).toBe(false)
  })
})

describe('planMove', () => {
  const unplug = { type: 'unplugCable', cableId: 'c', end: 0 }
  const plug = { type: 'plugCable', cableId: 'c', end: 0, port: p2 }
  it('plugs in a loose end', () => expect(planMove(cable(null, p1), 0, p2)).toEqual([plug]))
  it('pulls out a plugged end', () => expect(planMove(cable(p1, null), 0, null)).toEqual([unplug]))

  it('moves a plug between ports', () =>
    expect(planMove(cable(p1, null), 0, p2)).toEqual([unplug, plug]))

  it('does nothing when the plug returns to its port', () =>
    expect(planMove(cable(p1, null), 0, p1)).toEqual([]))

  it('does nothing when a loose end is dropped nowhere', () =>
    expect(planMove(cable(null, p1), 0, null)).toEqual([]))
})

describe('numberOf', () => {
  it('counts cables of the same kind only', () => {
    const cables = (['patch', 'power', 'patch'] as const).map((kind) => cable(null, null, kind))
    expect(cables.map((item) => numberOf(item, cables))).toEqual([0, 0, 1])
    // A spare cable does not change the colours of the others.
    const spare = { ...cable(null, null), spare: true } as const
    expect(numberOf(cables[2]!, [spare, ...cables])).toBe(1)
  })
})

describe('hangBelow', () => {
  it('is beside a port that has no room below it', () => {
    expect(hangBelow({ x: 100, y: 100 })).toEqual({ x: 118, y: 174 })
    const low = hangBelow({ x: 100, y: 520 })
    expect(low.x).toBe(136)
    expect(low.y).toBeLessThan(SCENE.top + SCENE.height - 23)
  })
})

describe('placePlugs', () => {
  it('puts plugs on their ports', () =>
    expect(placePlugs(cable(p1, p2), 0, layout)).toEqual([
      expect.objectContaining({ x: 100 }),
      expect.objectContaining({ x: 200 }),
    ]))

  it('hangs a loose end below the plugged one', () => {
    const [, loose] = placePlugs(cable(p1, null), 0, layout)
    expect(loose.y).toBeGreaterThan(100)
    expect(placePlugs(cable(null, p1), 0, layout)[0]).toEqual(loose)
  })

  it('lays the loose end of a power cable on the floor, within reach', () => {
    const [, loose] = placePlugs(cable(p1, null, 'power'), 0, layout)
    expect(loose.y).toBeGreaterThan(FLOOR_Y)
    const farRight = { ...layout, ports: [placed(p1, SCENE.width - 10)] }
    const [other] = placePlugs(cable(null, p1, 'power'), 0, farRight)
    expect(other.x).toBeLessThan(SCENE.width)
  })

  it('leaves loose ends where the player put them, but not plugged ones', () => {
    const spots = [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ] as const

    expect(placePlugs(cable(null, null), 0, layout, spots)).toEqual(spots)

    expect(placePlugs(cable(p1, null), 0, layout, spots)).toEqual([
      expect.objectContaining({ x: 100 }),
      spots[1],
    ])

    expect(placePlugs(cable(null, p2), 0, layout, spots)).toEqual([
      spots[0],
      expect.objectContaining({ x: 200 }),
    ])
  })

  describe.each<[string, VisibleCable['kind'], RoomLayout['kind'], boolean]>([
    ['power cables beside the rack on the floor', 'power', 'rack', false],
    ['network cables of an office on the floor', 'patch', 'office', false],
    ['network cables on top of the rack', 'patch', 'rack', true],
  ])('lays unplugged %s', (_name, kind, roomKind, isOnRack) => {
    const room = { ...layout, kind: roomKind }

    // There are nine network cables at the front of the rack.
    const plugs = Array.from({ length: 9 }, (_, index) =>
      placePlugs(cable(null, null, kind), index, room),
    ).flat()

    const spare = placePlugs({ ...cable(null, null), spare: true }, 9, room)

    it('at the same height, above or below', () => {
      const [y, ...others] = new Set(plugs.map((plug) => plug.y))
      expect(others).toEqual([])
      expect(y! < RACK_FRAME.y).toBe(isOnRack)
      expect(y! > FLOOR_Y).toBe(!isOnRack)
    })

    it('within reach', () => plugs.forEach((plug) => expect(keepInScene(plug)).toEqual(plug)))

    it('with no plug on another one', () => {
      const all = (isOnRack ? plugs : [...plugs, ...spare]).map(({ x }) => x).sort((a, b) => a - b)

      all.slice(1).forEach((x, index) => {
        expect(x - all[index]!).toBeGreaterThanOrEqual(kind === 'power' ? 36 : 30)
      })
    })
  })

  it('has a fixed place for the spare cable', () => {
    const spare = { ...cable(null, null), spare: true } as const
    const place = placePlugs(spare, 0, layout)
    expect(placePlugs(spare, 3, layout)).toEqual(place)
    expect(place[1].x).toBeGreaterThan(place[0].x)
  })
})
