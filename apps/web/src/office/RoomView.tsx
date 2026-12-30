import { connectorFor, type Command, type EndIndex, type VisibleState } from '@netfixr/engine'
import { useState, type PointerEvent } from 'react'
import {
  cablePath,
  hangBelow,
  isSamePlug,
  numberOf,
  placePlugs,
  planMove,
  type PlugRef,
  type PlugSpots,
} from '../cabling/cabling.ts'
import { Jack, Plug } from '../cabling/Connectors.tsx'
import { plugExit } from '../cabling/Rj45.tsx'
import type { Messages } from '../i18n/messages.ts'
import { onActivate } from './activate.ts'
import { Backdrop } from './Backdrop.tsx'
import { DeviceShape } from './DeviceShape.tsx'
import { TurnButton } from './TurnButton.tsx'
import {
  findPortNear,
  isSamePort,
  keepInScene,
  layoutRoom,
  RACK,
  SCENE,
  toScenePoint,
  type PlacedPort,
  type Point,
  type RackSide,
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
  /** Settles when the view shows that the plug has left its port. */
  readonly pulled: Promise<void>
  readonly moved: boolean
}

/** Movements shorter than this are a click, not a drag. */
const DRAG_THRESHOLD = 6

const scenePoint = (event: PointerEvent<SVGSVGElement>): Point =>
  toScenePoint(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY })

export const RoomView = ({ view, t, spots, onPlace, onCommands, onUseDevice }: Props) => {
  const [selected, setSelected] = useState<PlugRef | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  /** Dropped, but the result is not known yet. Until then the plug must not jump back. */
  const [dropped, setDropped] = useState<HeldPlug | null>(null)
  const [side, setSide] = useState<RackSide>('front')
  const held = drag?.moved ? drag : dropped
  const look = lookOf(view.currentRoomId)
  const layout = layoutRoom(view.devices, look.mirrored, side)

  const cables = view.cables.filter(
    (cable) => layout.kind === 'office' || (cable.kind === 'patch') === (side === 'front'),
  )

  const movePlug = (plug: PlugRef, target: PlacedPort | null, dropped?: Drag): void => {
    setSelected(null)
    const index = cables.findIndex((item) => item.id === plug.cableId)
    const cable = cables[index]

    if (!cable) {
      return
    }

    const [a, b] = placePlugs(cable, index, layout, spots[cable.id])
    // Next to a port the plug hangs below it: it was pulled out there, or the port turns out to be occupied.
    const spot = !target && dropped ? dropped.point : hangBelow(target ?? (plug.end === 0 ? a : b))
    // The other end is remembered too, so that it stays where it is seen now.
    onPlace(cable.id, plug.end === 0 ? [spot, b] : [a, spot])

    if (!dropped) {
      void onCommands(planMove(cable, plug.end, target?.ref ?? null))
      return
    }

    // It was pulled out when the drag began, even if the view does not show that yet.
    setDropped({ plug, point: target ?? dropped.point })
    const { cableId, end } = plug

    const settled = target
      ? onCommands([{ type: 'plugCable', cableId, end, port: target.ref }])
      : dropped.pulled

    void settled.then(() => setDropped(null))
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
      pulled: Promise.resolve(),
      moved: false,
    })
  }

  const pointerMove = (event: PointerEvent<SVGSVGElement>): void => {
    if (!drag) {
      return
    }

    const point = scenePoint(event)
    const distance = Math.hypot(point.x - drag.from.x, point.y - drag.from.y)
    const starts = !drag.moved && distance >= DRAG_THRESHOLD
    const cable = cables.find((item) => item.id === drag.plug.cableId)

    setDrag({
      ...drag,
      point: keepInScene(point),
      moved: drag.moved || starts,
      // At once, so that lights go out while the plug is still in the player's hand.
      pulled:
        starts && cable?.ends[drag.plug.end]
          ? onCommands([{ type: 'unplugCable', ...drag.plug }])
          : drag.pulled,
    })
  }

  const pointerUp = (event: PointerEvent<SVGSVGElement>): void => {
    const point = scenePoint(event)
    const port = findPortNear(layout, point)
    setDrag(null)

    if (drag?.moved) {
      movePlug(drag.plug, port, { ...drag, point: keepInScene(point) })
    } else if (drag) {
      toggle(drag.plug)
    } else if (selected && port) {
      movePlug(selected, port)
    }
  }

  const pointerCancel = (): void => {
    setDrag(null)

    if (drag?.moved) {
      movePlug(drag.plug, null, drag)
    }
  }

  const describePort = ({ deviceLabel, port }: PlacedPort): string => t.port(deviceLabel, port)

  const selectedCable = cables.find((cable) => cable.id === selected?.cableId)
  const fitting = selected && selectedCable && connectorFor(selectedCable.kind, selected.end)

  return (
    <div className="room">
      <svg
        className="scene"
        viewBox={`0 ${SCENE.top} ${SCENE.width} ${SCENE.height}`}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerCancel}
      >
        <Backdrop kind={layout.kind} look={look} />
        {layout.devices.map((placed) => (
          <DeviceShape
            key={placed.device.id}
            placed={placed}
            side={side}
            t={t}
            onUse={(position) => onUseDevice(placed.device.id, position)}
            onPressPower={() =>
              void onCommands([{ type: 'pressPower', deviceId: placed.device.id }])
            }
          />
        ))}
        {layout.ports.map((placed, index) => {
          const { port, ref } = placed
          const className = `port ${placed.deviceKind}${port.connector === fitting ? ' target' : ''}`

          const common = {
            transform: `translate(${placed.x} ${placed.y})`,
            'aria-label': describePort(placed),
          }

          return port.connector === 'captive' ? (
            <g key={`${ref.deviceId}/${ref.portId}`} className={className} role="img" {...common}>
              <Jack port={port} index={index} />
            </g>
          ) : (
            <g
              key={`${ref.deviceId}/${ref.portId}`}
              className={className}
              role="button"
              tabIndex={selected ? 0 : -1}
              onKeyDown={onActivate(() => selected && movePlug(selected, placed))}
              {...common}
            >
              <Jack port={port} index={index} />
            </g>
          )
        })}
        {cables.map((cable, index) => {
          const number = numberOf(cable, cables)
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
            <g
              key={cable.id}
              className={`cable cable-${cable.kind === 'patch' ? number % 5 : 'power'}`}
            >
              <path d={cablePath(exitOf(0), exitOf(1))} />
              {([0, 1] as const).map((end) => {
                const fits = connectorFor(cable.kind, end)

                if (fits === 'captive') {
                  return null
                }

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
                    aria-label={t.cableEnd(
                      t.cable(cable.kind, number),
                      t.end(fits, end + 1),
                      placed ? describePort(placed) : null,
                    )}
                    transform={`translate(${point.x} ${point.y})`}
                    onKeyDown={onActivate(() => toggle(plug))}
                  >
                    <Plug fits={fits} pluggedIn={isInPort(end)} />
                  </g>
                )
              })}
            </g>
          )
        })}
        {layout.kind === 'rack' && (
          <TurnButton
            label={side === 'front' ? t.showRear : t.showFront}
            x={RACK.right + 30}
            y={RACK.top - 8}
            onTurn={() => {
              setSelected(null)
              setSide(side === 'front' ? 'rear' : 'front')
            }}
          />
        )}
      </svg>
      {selected && selectedCable && (
        <div className="card selection">
          <span>
            {t.selectedCable(t.cable(selectedCable.kind, numberOf(selectedCable, cables)))}
          </span>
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
