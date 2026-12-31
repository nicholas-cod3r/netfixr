import type { Connector } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import type { Point } from '../office/layout.ts'
import { endSpot, measureCovered, portBox, routeCable, sample, toPath } from './cable-path.ts'

const [upper, below, right] = [
  { x: 200, y: 100 },
  { x: 200, y: 250 },
  { x: 500, y: 100 },
]

const route = (a: Point, b: Point, others: Point[] = [], connector: Connector = 'rj45') => {
  const ends = [endSpot(a, connector, true), endSpot(b, connector, true)] as const
  const boxes = others.map((other) => portBox(other, connector))
  const points = sample(routeCable(...ends, boxes, 6))
  const all = [...ends.map(({ box }) => box), ...boxes]
  return { points, covered: measureCovered(points, all, 6), xs: points.map(({ x }) => x) }
}

describe('endSpot', () => {
  it('is where the cable leaves the plug, which is longer outside of a port', () => {
    expect(endSpot(upper, 'rj45', true)).toMatchObject({ x: 200, y: 114 })
    expect(endSpot(upper, 'rj45', false)).toMatchObject({ x: 200, y: 123 })
  })
})

describe('measureCovered', () => {
  const box = { left: 0, right: 10, top: 0, bottom: 10 }

  const line = [
    { x: 11, y: 2 },
    { x: 11, y: 5 },
    { x: 11, y: 12 },
  ]

  it('takes the thickness of the cable into account', () => {
    expect(measureCovered(line, [box], 1)).toBe(0)
    expect(measureCovered(line, [box], 4)).toBe(3)
  })
})

describe('routeCable', () => {
  it('hangs through where nothing is in the way', () => {
    const { points, covered } = route(upper, right)
    expect([points[0], points.at(-1), covered]).toEqual([{ x: 200, y: 114 }, { x: 500, y: 114 }, 0])
    expect(Math.max(...points.map(({ y }) => y))).toBeGreaterThan(150)
  })

  it('hangs lower to get below a port', () => {
    const free = route(upper, right)
    const obstructed = route(upper, right, [{ x: 350, y: 158 }])
    const depth = ({ points }: typeof free) => Math.max(...points.map(({ y }) => y))
    expect(depth(obstructed)).toBeGreaterThan(depth(free))
    expect(obstructed.covered).toBe(0)
  })

  it.each<Connector>(['rj45', 'inlet', 'schuko'])('does not cover its own %s plug', (connector) =>
    expect(route(upper, below, [], connector).covered).toBe(0),
  )

  it('goes the same way, whichever end is the first', () => {
    const [there, back] = [route(upper, below), route(below, upper)]
    expect(back.xs).toEqual(there.xs)
  })

  it('reaches the lower plug on the side from which it comes', () => {
    expect(Math.max(...route({ x: 260, y: 100 }, below).xs.slice(-20))).toBeGreaterThan(215)
    expect(Math.min(...route({ x: 140, y: 100 }, below).xs.slice(-20))).toBeLessThan(185)
  })

  it('takes the other side when there is a port on the first one', () => {
    const { xs, covered } = route(upper, below, [{ x: 170, y: 250 }])
    expect(covered).toBe(0)
    expect(Math.max(...xs)).toBeGreaterThan(215)
  })
})

it('toPath prints curves for a drawing', () => {
  const curve = [1, 2, 3, 4].map((value) => ({ x: value, y: value * 10 }))
  expect(toPath(curve)).toBe('M 1 10 C 2 20, 3 30, 4 40')
})
