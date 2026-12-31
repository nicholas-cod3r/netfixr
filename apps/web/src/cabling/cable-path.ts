import type { Connector } from '@netfixr/engine'
import { SCENE, type Point } from '../office/layout.ts'

export interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/** One end of a cable: where it leaves the plug, always downwards, and what the plug covers. */
export interface CableEndSpot extends Point {
  readonly box: Box
}

type Size = readonly [halfWidth: number, up: number, down: number]

/** Of the ports with a plug in them, from the centre. The last number is where the cable leaves. */
const portSizes: Readonly<Record<Connector, Size>> = {
  rj45: [17, 18, 14],
  sc: [13, 14, 16],
  inlet: [23, 18, 20],
  c13: [23, 18, 20],
  schuko: [23, 23, 19],
  captive: [9, 9, 16],
}

/** Of the plugs that are not in a port. */
const looseSizes: Readonly<Record<Connector, Size>> = {
  rj45: [12, 22, 23],
  sc: [8, 20, 23],
  inlet: [19, 22, 23],
  c13: [21, 25, 23],
  schuko: [20, 25, 23],
  captive: portSizes.captive,
}

const boxAround = ({ x, y }: Point, [halfWidth, up, down]: Size, scale = 1): Box => ({
  left: x - halfWidth * scale,
  right: x + halfWidth * scale,
  top: y - up * scale,
  bottom: y + down * scale,
})

export const portBox = (centre: Point, connector: Connector, scale?: number): Box =>
  boxAround(centre, portSizes[connector], scale)

/** `scale` is that of the port. */
export const endSpot = (
  centre: Point,
  fits: Connector,
  pluggedIn: boolean,
  scale?: number,
): CableEndSpot => {
  const box = boxAround(centre, (pluggedIn ? portSizes : looseSizes)[fits], scale)
  return { x: centre.x, y: box.bottom, box }
}

/** A start, followed by curves of three points each: two that pull the curve, and its end. */
type Curves = readonly Point[]

/** What is lower than this may be outside of the window. */
const LOWEST = SCENE.top + SCENE.height - 4

/** Pulls a curve down, but not out of sight: a cable that is that low lies on the floor. */
const below = (y: number, distance: number): number => Math.max(y, Math.min(y + distance, LOWEST))

/** Hangs through between the two ends. */
const hang = (a: Point, b: Point, slack: number): Curves => {
  const sag = (30 + Math.hypot(a.x - b.x, a.y - b.y) * 0.15) * slack

  /** What cannot hang down runs along the floor instead, towards the other end. */
  const pull = (from: Point, to: Point): Point => {
    const y = below(from.y, sag)
    const onFloor = 1 - (y - from.y) / sag
    return { x: from.x + ((to.x - from.x) / 2) * onFloor, y }
  }

  return [a, pull(a, b), pull(b, a), b]
}

/** How much room a cable needs to turn back up to a plug. */
const TURN = 24

/** Comes from above, passes beside the lower plug, and turns back up to it. */
const passBeside = (upper: Point, lower: CableEndSpot, side: number, thickness: number): Curves => {
  const { box } = lower
  const x = lower.x + side * ((box.right - box.left) / 2 + thickness / 2 + 1)

  const [top, bottom] = [
    { x, y: box.top - 6 },
    { x, y: box.bottom },
  ]

  const pull = (top.y - upper.y) / 2
  return [
    upper,
    { x: upper.x, y: upper.y + pull },
    { x, y: top.y - pull },
    top,
    top,
    bottom,
    bottom,
    { x, y: below(lower.y, TURN) },
    { x: lower.x, y: below(lower.y, TURN) },
    lower,
  ]
}

const STEPS = 24

/** Points along the curves, close enough to each other to notice everything that is covered. */
export const sample = (curves: Curves): Point[] =>
  Array.from({ length: (curves.length - 1) / 3 }, (_curve, index) => {
    const [a, b, c, d] = curves.slice(index * 3, index * 3 + 4) as [Point, Point, Point, Point]

    return Array.from({ length: STEPS + 1 }, (_step, step) => {
      const t = step / STEPS
      const s = 1 - t

      const mix = (axis: 'x' | 'y'): number =>
        s ** 3 * a[axis] + 3 * s * s * t * b[axis] + 3 * s * t * t * c[axis] + t ** 3 * d[axis]

      return { x: mix('x'), y: mix('y') }
    })
  }).flat()

export const isInside = ({ x, y }: Point, { left, right, top, bottom }: Box): boolean =>
  x > left && x < right && y > top && y < bottom

/** How long a cable of this thickness is in front of any of the boxes. */
export const measureCovered = (
  points: readonly Point[],
  boxes: readonly Box[],
  thickness: number,
): number =>
  points.reduce((sum, { x, y }, index) => {
    const isCovering = boxes.some(
      ({ left, right, top, bottom }) =>
        x > left - thickness / 2 && x < right + thickness / 2 && y > top && y < bottom,
    )

    const before = points[index - 1]
    return isCovering && before ? sum + Math.hypot(x - before.x, y - before.y) : sum
  }, 0)

/**
 * The way of a cable between its two plugs. It hangs through, unless it would cover a port, a plug or a
 * light that way: then it takes the way that covers the least of them.
 */
export const routeCable = (
  a: CableEndSpot,
  b: CableEndSpot,
  obstacles: readonly Box[],
  thickness: number,
): Curves => {
  const boxes = [a.box, b.box, ...obstacles]
  const [upper, lower] = a.y <= b.y ? [a, b] : [b, a]
  const ways = [hang(upper, lower, 1), hang(upper, lower, 1.4), hang(upper, lower, 1.8)]

  if (lower.box.top - upper.y > TURN) {
    // First on the side from which the cable comes.
    const side = upper.x > lower.x ? 1 : -1

    ways.push(passBeside(upper, lower, side, thickness), passBeside(upper, lower, -side, thickness))
  }

  const rated = ways.map((way) => ({ way, covered: measureCovered(sample(way), boxes, thickness) }))
  return rated.reduce((best, item) => (item.covered < best.covered ? item : best)).way
}

/**
 * The part of a cable that is in front of the tools, when one of its ends is in a port that they cover: it
 * begins where the cable comes out from behind them.
 */
export const comeOut = (points: readonly Point[], end: Point, covers: readonly Box[]): Point[] => {
  const [first] = points
  const fromEnd = first?.x === end.x && first.y === end.y ? [...points] : points.toReversed()
  const out = fromEnd.findIndex((point) => !covers.some((cover) => isInside(point, cover)))
  return out < 0 ? [] : fromEnd.slice(out)
}

export const toLine = (points: readonly Point[]): string =>
  points.map(({ x, y }, index) => `${index ? 'L' : 'M'} ${x} ${y}`).join(' ')

export const toPath = ([start, ...rest]: Curves): string => {
  const print = ({ x, y }: Point): string => `${x} ${y}`
  return `M ${print(start!)} C ${rest.map(print).join(', ')}`
}
