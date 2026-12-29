import type { Command, EndIndex, VisibleState } from '@netfixr/engine'
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  cablePath,
  hangBelow,
  isSamePlug,
  placePlugs,
  planMove,
  type PlugRef,
  type PlugSpots,
} from '../cabling/cabling.ts'
import { plugExit, Rj45Jack, Rj45Plug } from '../cabling/Rj45.tsx'
import type { Messages } from '../i18n/messages.ts'
import { Backdrop } from './Backdrop.tsx'
import { DeviceShape } from './DeviceShape.tsx'
import {
  findPortNear,
  isSamePort,
  keepInScene,
  layoutRoom,
  SCENE,
  toScenePoint,
  type PlacedPort,
  type Point,
} from './layout.ts'
import { lookOf } from './room-look.ts'

interface Props {
  readonly view: VisibleState
  readonly t: Messages
  /** Where the player left the plugs, by cable. */
  readonly spots: Readonly<Record<string, PlugSpots>>
  readonly onPlace: (cableId: string, spots: PlugSpots) => void
  /** Settles when the view shows the result. */
  readonly onCommands: (commands: Command[]) => Promise<void>
  /** `position` is the middle of the device's screen on the page. */
  readonly onUseDevice: (deviceId: string, position: Point) => void
}

interface HeldPlug {
  readonly plug: PlugRef
  readonly point: Point
}

interface Drag extends HeldPlug {
  readonly from: Point
  readonly moved: boolean
}

/** Movements shorter than this are a click, not a drag. */
const DRAG_THRESHOLD = 6

const scenePoint = (event: PointerEvent<SVGSVGElement>): Point =>
  toScenePoint(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY })

const onActivate =
  (action: () => void) =>
  (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return
    }

    event.preventDefault()
    action()
  }

export const RoomView = ({ view, t, spots, onPlace, onCommands, onUseDevice }: Props) => {
  const [selected, setSelected] = useState<PlugRef | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  /** Dropped, but the result is not known yet. Until then the plug must not jump back. */
  const [dropped, setDropped] = useState<HeldPlug | null>(null)
  const held = drag?.moved ? drag : dropped
  const look = lookOf(view.currentRoomId)
  const layout = layoutRoom(view.devices, look.mirrored)

  const movePlug = (plug: PlugRef, target: PlacedPort | null, dropPoint?: Point): void => {
    setSelected(null)
    const index = view.cables.findIndex((item) => item.id === plug.cableId)
    const cable = view.cables[index]

    if (!cable) {
      return
    }

    const [a, b] = placePlugs(cable, index, layout, spots[cable.id])
    // Next to a port the plug hangs below it: it was pulled out there, or the port turns out to be occupied.
    const spot = !target && dropPoint ? dropPoint : hangBelow(target ?? (plug.end === 0 ? a : b))
    // The other end is remembered too, so that it stays where it is seen now.
    onPlace(cable.id, plug.end === 0 ? [spot, b] : [a, spot])
    const commands = planMove(cable, plug.end, target?.ref ?? null)

    if (commands.length === 0) {
      return
    }

    if (dropPoint) {
      setDropped({ plug, point: target ?? dropPoint })
    }

    void onCommands(commands).then(() => setDropped(null))
  }

  const toggle = (plug: PlugRef): void => setSelected(isSamePlug(selected, plug) ? null : plug)

  const pointerDown = (event: PointerEvent<SVGSVGElement>): void => {
    const plug = (event.target as Element).closest<SVGElement>('[data-cable]')

    if (!plug) {
      return
    }

    // The drag goes on over the buttons and the ticket, which cover parts of the room.
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = scenePoint(event)
    const end: EndIndex = plug.dataset['end'] === '0' ? 0 : 1

    setDrag({
      plug: { cableId: plug.dataset['cable'] as string, end },
      from: point,
      point,
      moved: false,
    })
  }

  const pointerMove = (event: PointerEvent<SVGSVGElement>): void => {
    if (!drag) {
      return
    }

    const point = scenePoint(event)
    const distance = Math.hypot(point.x - drag.from.x, point.y - drag.from.y)
    setDrag({ ...drag, point: keepInScene(point), moved: drag.moved || distance >= DRAG_THRESHOLD })
  }

  const pointerUp = (event: PointerEvent<SVGSVGElement>): void => {
    const point = scenePoint(event)
    const port = findPortNear(layout, point)
    setDrag(null)

    if (drag?.moved) {
      movePlug(drag.plug, port, keepInScene(point))
    } else if (drag) {
      toggle(drag.plug)
    } else if (selected && port) {
      movePlug(selected, port)
    }
  }

  const describePort = ({ deviceLabel, port }: PlacedPort): string =>
    t.port(deviceLabel, port.label, port.led)

  const selectedCable = view.cables.find((cable) => cable.id === selected?.cableId)

  return (
    <div className="room">
      <svg
        className="scene"
        viewBox={`0 ${SCENE.top} ${SCENE.width} ${SCENE.height}`}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        <Backdrop kind={layout.kind} look={look} />
        {layout.devices.map((placed) => (
          <DeviceShape
            key={placed.device.id}
            placed={placed}
            t={t}
            onUse={(position) => onUseDevice(placed.device.id, position)}
          />
        ))}
        {layout.ports.map((placed, index) => (
          <g
            key={`${placed.ref.deviceId}/${placed.ref.portId}`}
            className={`port ${placed.deviceKind}${selected ? ' target' : ''}`}
            transform={`translate(${placed.x} ${placed.y})`}
            role="button"
            aria-label={describePort(placed)}
            tabIndex={selected ? 0 : -1}
            onKeyDown={onActivate(() => selected && movePlug(selected, placed))}
          >
            <Rj45Jack led={placed.port.led} index={index} />
          </g>
        ))}
        {view.cables.map((cable, index) => {
          const resting = placePlugs(cable, index, layout, spots[cable.id])

          const heldPoint = (end: EndIndex): Point | null =>
            held && isSamePlug(held.plug, { cableId: cable.id, end }) ? held.point : null

          const pointOf = (end: EndIndex): Point => heldPoint(end) ?? resting[end]
          /** A plug that is being moved has already left its port. */
          const isInPort = (end: EndIndex): boolean => cable.ends[end] !== null && !heldPoint(end)

          const exitOf = (end: EndIndex): Point => ({
            x: pointOf(end).x,
            y: pointOf(end).y + plugExit(isInPort(end)),
          })

          return (
            <g key={cable.id} className={`cable cable-${index % 5}`}>
              <path d={cablePath(exitOf(0), exitOf(1))} />
              {([0, 1] as const).map((end) => {
                const plug = { cableId: cable.id, end }
                const point = pointOf(end)
                const ref = cable.ends[end]
                const placed = ref && layout.ports.find((item) => isSamePort(item.ref, ref))
                return (
                  <g
                    key={end}
                    className={isSamePlug(selected, plug) ? 'plug selected' : 'plug'}
                    data-cable={cable.id}
                    data-end={end}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSamePlug(selected, plug)}
                    aria-label={t.cableEnd(cable.id, end + 1, placed ? describePort(placed) : null)}
                    transform={`translate(${point.x} ${point.y})`}
                    onKeyDown={onActivate(() => toggle(plug))}
                  >
                    <Rj45Plug pluggedIn={isInPort(end)} />
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      {selected && selectedCable && (
        <div className="card selection">
          <span>{t.selectedCable(selectedCable.id)}</span>
          {selectedCable.ends[selected.end] && (
            <button type="button" onClick={() => movePlug(selected, null)}>
              {t.pullOut}
            </button>
          )}
          <button type="button" onClick={() => setSelected(null)}>
            {t.cancel}
          </button>
        </div>
      )}
    </div>
  )
}
