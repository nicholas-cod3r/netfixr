import type { VisibleTool } from '@netfixr/engine'
import { useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { PlugSpots } from '../cabling/cabling.ts'
import {
  DRAG_THRESHOLD,
  keepInScene,
  keepToolInScene,
  toScenePoint,
  type Point,
} from '../office/layout.ts'
import { COILED_CABLE, TOOL_SIZES } from './tool-sizes.ts'

/** The drawer into which tools can be dropped. */
export const TOOL_BAG_ID = 'tools'

export interface Carried {
  readonly tool: VisibleTool
  /** Where the upper left corner of the tool is in the scene. May be outside of what is visible. */
  readonly spot: Point
  readonly fromBag: boolean
  readonly overBag: boolean
}

export interface DragHandlers {
  readonly onPointerDown: (event: PointerEvent) => void
  readonly onPointerMove: (event: PointerEvent) => void
  readonly onPointerLeave: (event: PointerEvent) => void
  readonly onPointerUp: (event: PointerEvent) => void
  readonly onPointerCancel: () => void
}

interface Grab {
  /** Where the pointer went down on the page. */
  readonly from: Point
  /** From the corner of the tool to the pointer, in the scene. */
  readonly offset: Point
  readonly moved: boolean
}

export interface Carry {
  readonly carried: Carried | null
  /** Where the player has put the testers in the current room, by tool. */
  readonly spots: Readonly<Record<string, Point>>
  /** `spot` is where the tool is in the room now, or null if it is dragged out of the bag. */
  readonly handlersFor: (tool: VisibleTool, spot: Point | null) => DragHandlers
  /** Whether the last press was a drag: the browser reports a click after that too. */
  readonly wasDragged: () => boolean
  /** The room itself moves a spare cable, by one of its plugs, but the bag has to know about it. */
  readonly cable: {
    readonly hold: (tool: VisibleTool, event: PointerEvent) => void
    /** Tells whether it was dropped into the bag. */
    readonly drop: (tool: VisibleTool, event: PointerEvent) => boolean
    readonly letGo: () => void
  }
}

interface Options {
  /** The box that the scene fills. */
  readonly scene: RefObject<HTMLElement | null>
  readonly roomId: string
  /** A spare cable was dropped in the room; `spots` are where its plugs lie. */
  readonly onLayDown: (toolId: string, spots: PlugSpots) => void
  /** Both settle when the view shows the result. */
  readonly onPlace: (toolId: string) => Promise<unknown>
  readonly onPack: (toolId: string) => Promise<unknown>
}

const middleOf = ({ kind }: VisibleTool): Point => {
  const { width, height } = TOOL_SIZES[kind]
  return { x: width / 2, y: height / 2 }
}

/** Dragging tools out of the bag, around in the room and back into the bag. */
export const useCarry = ({ scene, roomId, onLayDown, onPlace, onPack }: Options): Carry => {
  const [carried, setCarried] = useState<Carried | null>(null)

  /** By room, so that a tool is not looked for at a place of another room. */
  const [placed, setPlaced] = useState<Readonly<Record<string, Readonly<Record<string, Point>>>>>(
    {},
  )

  const grab = useRef<Grab | null>(null)
  const dragged = useRef(false)

  const scenePoint = (event: PointerEvent): Point =>
    toScenePoint(scene.current!.getBoundingClientRect(), { x: event.clientX, y: event.clientY })

  const putDown = (tool: VisibleTool, spot: Point): void => {
    const corner = keepToolInScene(tool.kind, spot)

    if (tool.kind === 'patchCable') {
      const [a, b] = COILED_CABLE.plugs
      const lie = ({ x, y }: Point): Point => keepInScene({ x: corner.x + x, y: corner.y + y })
      onLayDown(tool.id, [lie(a), lie(b)])
      return
    }

    setPlaced((current) => ({
      ...current,
      [roomId]: { ...current[roomId], [tool.id]: corner },
    }))
  }

  const follow = (
    tool: VisibleTool,
    event: PointerEvent,
    offset: Point,
    fromBag: boolean,
  ): Carried => {
    const { x, y } = scenePoint(event)
    const target = document.elementFromPoint(event.clientX, event.clientY)
    return {
      tool,
      spot: { x: x - offset.x, y: y - offset.y },
      fromBag,
      overBag: !!target?.closest(`[data-drawer="${TOOL_BAG_ID}"]`),
    }
  }

  const letGo = (): void => setCarried(null)

  const cable: Carry['cable'] = {
    hold: (tool, event) => setCarried(follow(tool, event, middleOf(tool), false)),
    drop: (tool, event) => {
      const end = follow(tool, event, middleOf(tool), false)

      if (end.overBag) {
        setCarried(end)
        void onPack(tool.id).then(letGo)
      } else {
        letGo()
      }

      return end.overBag
    },
    letGo,
  }

  const handlersFor = (tool: VisibleTool, spot: Point | null): DragHandlers => {
    /** From here on the tool gets everything that the pointer does, also a click. */
    const capture = ({ currentTarget, pointerId }: PointerEvent): void =>
      currentTarget.setPointerCapture(pointerId)

    return {
      // Not captured yet: a tool may have buttons of its own, which have to get their clicks.
      onPointerDown: (event) => {
        dragged.current = false
        const { x, y } = scenePoint(event)

        grab.current = {
          from: { x: event.clientX, y: event.clientY },
          // Out of the bag it is held in the middle.
          offset: spot ? { x: x - spot.x, y: y - spot.y } : middleOf(tool),
          moved: false,
        }
      },
      onPointerMove: (event) => {
        if (!grab.current) {
          return
        }

        const { from } = grab.current
        const distance = Math.hypot(event.clientX - from.x, event.clientY - from.y)

        if (grab.current.moved || distance >= DRAG_THRESHOLD) {
          capture(event)
          grab.current = { ...grab.current, moved: true }
          dragged.current = true
          setCarried(follow(tool, event, grab.current.offset, spot === null))
        }
      },
      // A quick movement may leave the tool before anything else is reported.
      onPointerLeave: (event) => {
        if (grab.current) {
          capture(event)
        }
      },
      onPointerUp: (event) => {
        const held = grab.current
        grab.current = null

        if (!held?.moved) {
          return
        }

        // Otherwise the room would take it for a click on the port under the pointer.
        event.stopPropagation()
        const end = follow(tool, event, held.offset, spot === null)

        if (!end.overBag) {
          putDown(tool, end.spot)
        }

        if (end.fromBag === end.overBag) {
          letGo()
        } else {
          setCarried(end)
          void (end.overBag ? onPack : onPlace)(tool.id).then(letGo)
        }
      },
      onPointerCancel: () => {
        grab.current = null
        letGo()
      },
    }
  }

  // Exactly where the hand is, even beyond the edge: over the bag both pictures of it have to match.
  const moving = carried && !carried.fromBag ? { [carried.tool.id]: carried.spot } : {}

  return {
    carried,
    spots: { ...placed[roomId], ...moving },
    handlersFor,
    wasDragged: () => dragged.current,
    cable,
  }
}
