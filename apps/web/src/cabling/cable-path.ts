import type { Connector } from '@netfixr/engine'
import type { Point } from '../office/layout.ts'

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

const boxAround = ({ x, y }: Point, [halfWidth, up, down]: Size): Box => ({
  left: x - halfWidth,
  right: x + halfWidth,
  top: y - up,
  bottom: y + down,
})

export const portBox = (centre: Point, connector: Connector): Box =>
  boxAround(centre, portSizes[connector])

export const endSpot = (centre: Point, fits: Connector, pluggedIn: boolean): CableEndSpot => {
  const box = boxAround(centre, (pluggedIn ? portSizes : looseSizes)[fits])
  return { x: centre.x, y: box.bottom, box }
}

/** A start, followed by curves of three points each: two that pull the curve, and its end. */
type Curves = readonly Point[]

/** Hangs through between the two ends. */
const hang = (a: Point, b: Point, slack: number): Curves => {
  const sag = (30 + Math.hypot(a.x - b.x, a.y - b.y) * 0.15) * slack
  return [a, { x: a.x, y: a.y + sag }, { x: b.x, y: b.y + sag }, b]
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
    { x, y: lower.y + TURN },
    { x: lower.x, y: lower.y + TURN },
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

export const toPath = ([start, ...rest]: Curves): string => {
  const print = ({ x, y }: Point): string => `${x} ${y}`
  return `M ${print(start!)} C ${rest.map(print).join(', ')}`
}
