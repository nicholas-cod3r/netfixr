import {
  connectorFor,
  type Command,
  type EndIndex,
  type VisibleCable,
  type VisibleDevice,
  type VisibleState,
} from '@netfixr/engine'
import { useState, type PointerEvent, type ReactNode } from 'react'
import { endSpot, portBox, routeCable, toPath } from '../cabling/cable-path.ts'
import {
  hangBelow,
  isNetworkCable,
  isSamePlug,
  numberOf,
  placePlugs,
  planMove,
  type PlugRef,
  type PlugSpots,
} from '../cabling/cabling.ts'
import { Jack, Plug } from '../cabling/Connectors.tsx'
import { cableColours, type Messages } from '../i18n/messages.ts'
import { isTesterKind } from '../tools/TesterShape.tsx'
import type { Carry, DragHandlers } from '../tools/use-carry.ts'
import { onActivate } from './activate.ts'
import { Backdrop } from './Backdrop.tsx'
import type { PowerPhase } from '../desktop/use-power.ts'
import { DeviceShape } from './DeviceShape.tsx'
import { MonitorPictures } from './MonitorPictures.tsx'
import { TurnButton } from './TurnButton.tsx'
import {
  DRAG_THRESHOLD,
  findPortNear,
  isSamePort,
  keepInScene,
  layoutRoom,
  RACK,
  SCENE,
  toScenePoint,
  type PlacedDevice,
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
  /** Moves the tools, and tells where they are. */
  readonly carry: Pick<Carry, 'spots' | 'handlersFor' | 'cable'>
  /** What the monitor of a computer shows, or null when it is dark. */
  readonly renderScreen: (device: VisibleDevice) => ReactNode
  readonly onPlace: (cableId: string, spots: PlugSpots) => void
  /** Settles when the view shows the result. */
  readonly onCommands: (commands: Command[]) => Promise<unknown>
  /** Undefined while the device is not being turned on or off. */
  readonly phaseOf: (device: VisibleDevice) => PowerPhase | undefined
  readonly onPressPower: (device: VisibleDevice) => void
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
  readonly pulled: Promise<unknown>
  readonly moved: boolean
}

const scenePoint = (event: PointerEvent<SVGSVGElement>): Point =>
  toScenePoint(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY })

export const RoomView = ({
  view,
  t,
  spots,
  carry,
  renderScreen,
  onPlace,
  onCommands,
  phaseOf,
  onPressPower,
  onUseDevice,
}: Props) => {
  const [selected, setSelected] = useState<PlugRef | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  /** Dropped, but the result is not known yet. Until then the plug must not jump back. */
  const [dropped, setDropped] = useState<HeldPlug | null>(null)
  const [side, setSide] = useState<RackSide>('front')
  const held = drag?.moved ? drag : dropped
  const look = lookOf(view.currentRoomId)
  const layout = layoutRoom(view.devices, look.mirrored, side, carry.spots)

  const computers = layout.devices.filter(({ device }) => device.kind === 'workstation')

  const cables = view.cables.filter(
    (cable) => layout.kind === 'office' || isNetworkCable(cable) === (side === 'front'),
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

  const nameOf = (cable: VisibleCable): string =>
    cable.spare ? t.spareCable : t.cable(cable.kind, numberOf(cable, cables))

  /** The same cable as a tool, if it is one that can be put into the bag. */
  const asTool = ({ cableId }: PlugRef) => view.tools.find((tool) => tool.id === cableId)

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
    const tool = asTool(drag.plug)

    if (tool && (drag.moved || starts)) {
      carry.cable.hold(tool, event)
    }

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

    const tool = drag?.moved ? asTool(drag.plug) : undefined

    if (drag && tool && carry.cable.drop(tool, event)) {
      // If it cannot be packed, because the other end is plugged in, it lies where it was taken from.
      movePlug(drag.plug, null, { ...drag, point: keepInScene(hangBelow(drag.from)) })
    } else if (drag?.moved) {
      movePlug(drag.plug, port, { ...drag, point: keepInScene(point) })
    } else if (drag) {
      toggle(drag.plug)
    } else if (selected && port) {
      movePlug(selected, port)
    }
  }

  const pointerCancel = (): void => {
    setDrag(null)
    carry.cable.letGo()

    if (drag?.moved) {
      movePlug(drag.plug, null, drag)
    }
  }

  const describePort = ({ deviceLabel, port }: PlacedPort): string => t.port(deviceLabel, port)

  const selectedCable = cables.find((cable) => cable.id === selected?.cableId)
  const fitting = selected && selectedCable && connectorFor(selectedCable.kind, selected.end)

  const toolHandlers = (deviceId: string): DragHandlers => {
    const tool = view.tools.find((item) => item.id === deviceId)!
    const placed = layout.devices.find((item) => item.device.id === deviceId)!
    return carry.handlersFor(tool, placed)
  }

  const drawDevice = (placed: PlacedDevice) => {
    const { id, kind } = placed.device

    const shape = (
      <DeviceShape
        key={id}
        placed={placed}
        side={side}
        phase={phaseOf(placed.device)}
        t={t}
        onUse={(position) => onUseDevice(id, position)}
        onPressPower={() => onPressPower(placed.device)}
      />
    )

    return isTesterKind(kind) ? (
      <g key={id} className="grabbable" {...toolHandlers(id)}>
        {shape}
      </g>
    ) : (
      shape
    )
  }

  const drawPort = (placed: PlacedPort, index: number) => {
    const { port, ref } = placed

    // The fibre goes on to the ceiling there, without anything to be seen.
    if (placed.deviceKind === 'fibreEntry') {
      return null
    }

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
        {...(isTesterKind(placed.deviceKind) ? toolHandlers(ref.deviceId) : {})}
        {...common}
      >
        <Jack port={port} index={index} />
      </g>
    )
  }

  const obstacles = layout.ports.map(({ ref, port, ...centre }) => ({
    ref,
    box: portBox(centre, port.connector),
  }))

  /** What there is to draw of a cable. */
  const describeCable = (cable: VisibleCable, index: number) => {
    const resting = placePlugs(cable, index, layout, spots[cable.id])

    const describeEnd = (end: EndIndex) => {
      const plug = { cableId: cable.id, end }
      const ref = cable.ends[end]
      const isHeld = held !== null && isSamePlug(held.plug, plug)
      const point = isHeld ? held.point : resting[end]
      const fits = connectorFor(cable.kind, end)
      // A plug that is being moved has already left its port.
      const isInPort = ref !== null && !isHeld
      const placed = ref && layout.ports.find((item) => isSamePort(item.ref, ref))

      return {
        plug,
        fits,
        point,
        isHeld,
        isInPort,
        placed,
        // The jack of a tester lies in front of the power cables, so its plug has to do so too.
        isBehind:
          isInPort && placed !== undefined && placed !== null && !isTesterKind(placed.deviceKind),
      }
    }

    const ends = [describeEnd(0), describeEnd(1)] as const
    const [a, b] = ends.map(({ point, fits, isInPort }) => endSpot(point, fits, isInPort))
    const isNetwork = isNetworkCable(cable)

    const colour =
      cable.kind === 'patch'
        ? numberOf(cable, cables) % cableColours.length
        : isNetwork
          ? 'fibre'
          : 'power'

    // While it is being dragged, a cable does not jump aside at every port on its way.
    const others = ends.some(({ isHeld }) => isHeld)
      ? []
      : obstacles.filter(({ ref }) => !cable.ends.some((end) => isSamePort(end, ref)))

    return {
      cable,
      ends,
      path: toPath(
        routeCable(
          a!,
          b!,
          others.map(({ box }) => box),
          isNetwork ? 6 : 9,
        ),
      ),
      isNetwork,
      className: `cable cable-${cable.spare ? 'spare' : colour}`,
    }
  }

  type DrawnCable = ReturnType<typeof describeCable>

  const drawPlug = (
    cable: VisibleCable,
    { plug, fits, point, isInPort, placed }: DrawnCable['ends'][EndIndex],
  ) =>
    fits !== 'captive' && (
      <g
        key={plug.end}
        className={isSamePlug(selected, plug) ? 'plug selected' : 'plug'}
        data-cable={cable.id}
        data-end={plug.end}
        role="button"
        tabIndex={0}
        aria-pressed={isSamePlug(selected, plug)}
        aria-label={t.cableEnd(
          nameOf(cable),
          t.end(fits, plug.end + 1),
          placed ? describePort(placed) : null,
        )}
        transform={`translate(${point.x} ${point.y})`}
        onKeyDown={onActivate(() => toggle(plug))}
      >
        <Plug fits={fits} pluggedIn={isInPort} />
      </g>
    )

  const drawn = cables.map(describeCable)

  /** The plugs that are in a port, which every cable passes in front of. */
  const drawPlugsBehind = ({ cable, ends, className }: DrawnCable) => (
    <g key={cable.id} className={className}>
      {ends.map((end) => end.isBehind && drawPlug(cable, end))}
    </g>
  )

  const drawCable = ({ cable, ends, path, className }: DrawnCable) => (
    <g key={cable.id} className={className}>
      <path className="cord" d={path} />
      {ends.map((end) => !end.isBehind && drawPlug(cable, end))}
    </g>
  )

  return (
    <div className="room">
      <MonitorPictures devices={computers} renderScreen={renderScreen} />
      <svg
        className="scene"
        viewBox={`0 ${SCENE.top} ${SCENE.width} ${SCENE.height}`}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerCancel}
      >
        <Backdrop kind={layout.kind} look={look} computers={computers} />
        {layout.devices.map((placed) => !isTesterKind(placed.device.kind) && drawDevice(placed))}
        {layout.ports.map(
          (placed, index) => !isTesterKind(placed.deviceKind) && drawPort(placed, index),
        )}
        {drawn.map(drawPlugsBehind)}
        {drawn.map((item) => !item.isNetwork && drawCable(item))}
        {/* The tools stand in front of the power cables, which would hang over their lamps. */}
        {layout.devices.map((placed) => isTesterKind(placed.device.kind) && drawDevice(placed))}
        {layout.ports.map(
          (placed, index) => isTesterKind(placed.deviceKind) && drawPort(placed, index),
        )}
        {drawn.map((item) => item.isNetwork && drawCable(item))}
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
          <span>{t.selectedCable(nameOf(selectedCable))}</span>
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
