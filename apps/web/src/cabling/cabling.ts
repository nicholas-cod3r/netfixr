import type { Command, EndIndex, PortRef, VisibleCable } from '@netfixr/engine'
import {
  FLOOR_Y,
  isSamePort,
  keepInScene,
  RACK,
  RACK_FRAME,
  SCENE,
  type Point,
  type RoomLayout,
} from '../office/layout.ts'

export interface PlugRef {
  readonly cableId: string
  readonly end: EndIndex
}

export const isSamePlug = (a: PlugRef | null, b: PlugRef): boolean =>
  a?.cableId === b.cableId && a.end === b.end

/** Moving a plug is one gesture for the player, but pulling out and plugging in are separate steps. */
export const planMove = (cable: VisibleCable, end: EndIndex, target: PortRef | null): Command[] => {
  const current = cable.ends[end]

  if (isSamePort(current, target)) {
    return []
  }

  const commands: Command[] = []

  if (current) {
    commands.push({ type: 'unplugCable', cableId: cable.id, end })
  }

  if (target) {
    commands.push({ type: 'plugCable', cableId: cable.id, end, port: target })
  }

  return commands
}

/** Where the player left the plugs of a cable. Only matters for loose ends. */
export type PlugSpots = readonly [Point, Point]

/** Where a plug comes to rest that is next to a port, but not in it. */
export const hangBelow = (port: Point): Point => {
  const spot = { x: port.x + 18, y: port.y + 74 }
  const visible = keepInScene(spot)
  // Without room below the port, the plug lies beside it, so that it does not cover it.
  return visible.y < spot.y ? keepInScene({ x: port.x + 36, y: spot.y }) : spot
}

/** For data: the others are for electricity. */
export const isNetworkCable = ({ kind }: Pick<VisibleCable, 'kind'>): boolean =>
  kind === 'patch' || kind === 'fibre'

/** Network cables are stiff and short, a power cable reaches the floor. */
const restBeside = (cable: VisibleCable, other: Point): Point =>
  isNetworkCable(cable)
    ? hangBelow(other)
    : { x: Math.min(other.x + 110, SCENE.width - 60), y: FLOOR_Y + 50 }

/**
 * Which one of its kind a cable is, so that it can be told from the others by colour or number. A spare
 * one has its own colour, and does not change that of the others.
 */
export const numberOf = (cable: VisibleCable, cables: readonly VisibleCable[]): number =>
  cables.filter((item) => item.kind === cable.kind && !item.spare).indexOf(cable)

const sideBySide = (x: number, y: number, gap: number): PlugSpots => [
  { x, y },
  { x: x + gap, y },
]

/** The spare one has a place of its own, which is free in every room. */
const SPARE = sideBySide(330, FLOOR_Y + 50, 60)

/** Where a cable lies that was never plugged in: a network cable on top of the rack, if there is one. */
const lieLoose = (cable: VisibleCable, index: number, kind: RoomLayout['kind']): PlugSpots => {
  if (cable.spare) {
    return SPARE
  }

  if (kind === 'rack' && isNetworkCable(cable)) {
    return sideBySide(RACK.left - 16 + index * 72, RACK_FRAME.y - 42, 34)
  }

  const x = 80 + index * 80
  return sideBySide(x + 50 < SPARE[0].x ? x : x + 110, SPARE[0].y, 40)
}

/**
 * Where both plugs of a cable are drawn. A loose end stays where the player left it. One that was never
 * touched hangs below the other end, or lies on the floor or on top of the rack.
 */
export const placePlugs = (
  cable: VisibleCable,
  index: number,
  layout: RoomLayout,
  spots?: PlugSpots,
): PlugSpots => {
  const at = (end: EndIndex): Point | undefined => {
    const ref = cable.ends[end]
    return ref ? layout.ports.find((port) => isSamePort(port.ref, ref)) : undefined
  }

  const [a, b] = [at(0) ?? spots?.[0], at(1) ?? spots?.[1]]
  const loose = lieLoose(cable, index, layout.kind)
  return [a ?? (b ? restBeside(cable, b) : loose[0]), b ?? (a ? restBeside(cable, a) : loose[1])]
}
