import {
  connectorFor,
  type CableEnd,
  type Command,
  type EndIndex,
  type PortRef,
  type VisibleCable,
  type VisibleDevice,
  type VisibleState,
} from '@netfixr/engine'
import { useState, type PointerEvent, type ReactNode } from 'react'
import {
  type Box,
  comeOut,
  endSpot,
  isInside,
  portBox,
  routeCable,
  sample,
  toLine,
  toPath,
} from '../cabling/cable-path.ts'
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
import { LAPTOP_SIZE } from '../tools/LaptopShape.tsx'
import { isToolKind } from '../tools/tool-sizes.ts'
import type { Carry, DragHandlers } from '../tools/use-carry.ts'
import { middleOf, onActivate } from './activate.ts'
import { Backdrop } from './Backdrop.tsx'
import type { PowerPhase } from '../desktop/use-power.ts'
import { DeviceShape } from './DeviceShape.tsx'
import { MonitorPictures } from './MonitorPictures.tsx'
import { TurnButton } from './TurnButton.tsx'
import {
  BEYOND,
  DRAG_THRESHOLD,
  findPortNear,
  isSamePort,
  keepInScene,
  layoutRoom,
  RACK,
  RACK_FRAME,
  SCENE,
  toScenePoint,
  type Area,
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
  readonly carry: Pick<Carry, 'spots' | 'handlersFor' | 'wasDragged' | 'cable'>
  /** Where a plug has just been refused. */
  readonly refusedPort: PortRef | null
  /** What else there is to use in the room, behind everything that can be moved. */
  readonly furniture?: ReactNode
  /** What the monitor of a computer shows, or null when it is dark. */
  readonly renderScreen: (device: VisibleDevice) => ReactNode
  readonly onPlace: (cableId: string, spots: PlugSpots) => void
  /** Settles when the view shows the result. */
  readonly onCommands: (commands: Command[]) => Promise<unknown>
  /** Undefined while the device is not being turned on or off. */
  readonly phaseOf: (device: VisibleDevice) => PowerPhase | undefined
  readonly isPrinting: (device: VisibleDevice) => boolean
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

const isTester = ({ device: { kind } }: PlacedDevice): boolean =>
  isToolKind(kind) && kind !== 'laptop'

const scenePoint = (event: PointerEvent<SVGSVGElement>): Point =>
  toScenePoint(event.currentTarget.getBoundingClientRect(), { x: event.clientX, y: event.clientY })

/** The whole room without these areas. */
const without = (areas: readonly Area[]): string =>
  [
    `M ${-BEYOND} ${-BEYOND} H ${2 * BEYOND} V ${2 * BEYOND} H ${-BEYOND} Z`,
    ...areas.map(({ x, y, width, height }) => `M ${x} ${y} h ${width} v ${height} h ${-width} Z`),
  ].join(' ')

const boxOf = ({ x, y, width, height }: Area): Box => ({
  left: x,
  right: x + width,
  top: y,
  bottom: y + height,
})

const glassOf = ({ x, y }: PlacedDevice): Area => {
  const { glass } = LAPTOP_SIZE
  return { ...glass, x: x + glass.x, y: y + glass.y }
}

export const RoomView = ({
  view,
  t,
  spots,
  carry,
  refusedPort,
  furniture,
  renderScreen,
  onPlace,
  onCommands,
  phaseOf,
  isPrinting,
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
  const layout = layoutRoom(view.devices, look.desk, side, carry.spots)

  const computers = layout.devices.filter(({ device }) => device.kind === 'workstation')
  const laptops = layout.devices.filter(({ device }) => device.kind === 'laptop')
  // Laptops first, because their pictures are seen through a hole in everything that is behind them.
  const tools = [...laptops, ...layout.devices.filter(isTester)]

  const isTurned = layout.kind === 'rack' && side === 'rear'

  /** Those at the front, where the cables of the tools still go when the rack is turned around. */
  const hiddenPorts = isTurned
    ? layoutRoom(view.devices, look.desk).ports.filter(
        ({ ref }) => !layout.ports.some((port) => isSamePort(port.ref, ref)),
      )
    : []

  const allPorts = { ...layout, ports: [...layout.ports, ...hiddenPorts] }

  /** The same on both sides of the rack, so that a loose cable stays where it lies. */
  const place = (cable: VisibleCable): PlugSpots => {
    const alike = view.cables.filter(
      (item) => layout.kind === 'office' || isNetworkCable(item) === isNetworkCable(cable),
    )

    return placePlugs(cable, alike.indexOf(cable), allPorts, spots[cable.id])
  }

  const isInHiddenPort = (ref: CableEnd): boolean =>
    hiddenPorts.some((port) => isSamePort(port.ref, ref))

  /** Whether the rack is in front of a plug: of one in a port there, or of one that hangs down from it. */
  const isBehindRack = (cable: VisibleCable, end: EndIndex): boolean => {
    if (held && isSamePlug(held.plug, { cableId: cable.id, end })) {
      return false
    }

    return (
      isInHiddenPort(cable.ends[end]) ||
      (cable.ends[end] === null &&
        isInHiddenPort(cable.ends[end === 0 ? 1 : 0]) &&
        isInside(place(cable)[end], boxOf(RACK_FRAME)))
    )
  }

  /** Each side of the rack has its own cables. From the rear, a network cable is seen that comes around it. */
  const isShown = (cable: VisibleCable): boolean =>
    layout.kind === 'office' ||
    (isNetworkCable(cable) ? !isBehindRack(cable, 0) || !isBehindRack(cable, 1) : side === 'rear')

  const cables = view.cables.filter(isShown)

  const movePlug = (plug: PlugRef, target: PlacedPort | null, dropped?: Drag): void => {
    setSelected(null)
    const cable = cables.find((item) => item.id === plug.cableId)

    if (!cable) {
      return
    }

    const [a, b] = place(cable)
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
    cable.spare ? t.spareCable : t.cable(cable.kind, numberOf(cable, view.cables))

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

  /** Only while the game is being developed: nothing tells the player that a router can be clicked. */
  const openRouter = (target: Element): void => {
    const shape = target.closest('.rack-device.router')

    if (shape) {
      const { id } = view.devices.find(({ kind }) => kind === 'router')!
      onUseDevice(id, middleOf(shape))
    }
  }

  const pointerUp = (event: PointerEvent<SVGSVGElement>): void => {
    const point = scenePoint(event)
    const port = findPortNear(layout, point)
    setDrag(null)

    const tool = drag?.moved ? asTool(drag.plug) : undefined

    if (drag && tool && carry.cable.drop(tool, event)) {
      // If it cannot be packed, because the connection is lost, it lies where it was taken from.
      movePlug(drag.plug, null, { ...drag, point: keepInScene(hangBelow(drag.from)) })
    } else if (drag?.moved) {
      movePlug(drag.plug, port, { ...drag, point: keepInScene(point) })
    } else if (drag) {
      toggle(drag.plug)
    } else if (selected && port) {
      movePlug(selected, port)
    } else if (import.meta.env.DEV && !selected) {
      openRouter(event.target as Element)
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

  /** The plug that the player is looking for a port for. What is in the hand comes first. */
  const moving = drag?.moved ? drag.plug : selected
  const movingCable = cables.find((cable) => cable.id === moving?.cableId)
  const fitting = moving && movingCable && connectorFor(movingCable.kind, moving.end)

  /** How a port is highlighted for that plug: less if there is already another one in it. */
  const highlightOf = ({ port, ref }: PlacedPort): string => {
    if (port.connector !== fitting) {
      return ''
    }

    // The plug in the hand has already left its port, even if the view does not show that yet.
    const isLeft = drag?.moved && isSamePort(movingCable!.ends[drag.plug.end], ref)
    return port.occupied && !isLeft ? ' target taken' : ' target'
  }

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
        isPrinting={isPrinting(placed.device)}
        t={t}
        onUse={(position) => onUseDevice(id, position)}
        onPressPower={() => onPressPower(placed.device)}
        onDiscardPages={() => void onCommands([{ type: 'discardPages', deviceId: id }])}
      />
    )

    return isToolKind(kind) ? (
      <g
        key={id}
        className="grabbable"
        data-tool={id}
        {...toolHandlers(id)}
        // Otherwise putting a laptop down could press what is under the pointer.
        onClickCapture={(event) => carry.wasDragged() && event.stopPropagation()}
      >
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

    const className = `port ${placed.deviceKind}${highlightOf(placed)}`

    const common = {
      transform: `translate(${placed.x} ${placed.y}) scale(${placed.scale})`,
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
        {...(isToolKind(placed.deviceKind)
          ? { 'data-tool': ref.deviceId, ...toolHandlers(ref.deviceId) }
          : {})}
        {...common}
      >
        <Jack port={port} index={index} low={placed.deviceKind === 'laptop'} />
      </g>
    )
  }

  const obstacles = layout.ports.map(({ ref, port, scale, ...centre }) => ({
    ref,
    box: portBox(centre, port.connector, scale),
  }))

  const toolBoxes = tools.map(boxOf)

  /** What there is to draw of a cable. */
  const describeCable = (cable: VisibleCable) => {
    const resting = place(cable)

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
        /** Behind the rack, where its plug cannot be seen. */
        isHidden: isBehindRack(cable, end),
        scale: isInPort ? placed?.scale : undefined,
        // The jack of a tester lies in front of the power cables, so its plug has to do so too.
        isBehind:
          isInPort && placed !== undefined && placed !== null && !isToolKind(placed.deviceKind),
      }
    }

    const ends = [describeEnd(0), describeEnd(1)] as const

    const [a, b] = ends.map(({ point, fits, isInPort, scale }) =>
      endSpot(point, fits, isInPort, scale),
    )

    const isNetwork = isNetworkCable(cable)

    const colour =
      cable.kind === 'patch'
        ? numberOf(cable, view.cables) % cableColours.length
        : isNetwork
          ? 'fibre'
          : 'power'

    // While it is being dragged, a cable does not jump aside at every port on its way.
    const others = ends.some(({ isHeld }) => isHeld)
      ? []
      : obstacles.filter(({ ref }) => !cable.ends.some((end) => isSamePort(end, ref)))

    const curves = routeCable(
      a!,
      b!,
      others.map(({ box }) => box),
      isNetwork ? 6 : 9,
    )

    /** The ends that are behind a tool, which stands in front of the port. */
    const hidden = [a!, b!].flatMap((spot, index) => {
      const covers = ends[index]!.isBehind ? toolBoxes.filter((box) => isInside(spot, box)) : []
      return covers.length ? [{ spot, covers }] : []
    })

    return {
      cable,
      ends,
      path: toPath(curves),
      /** What of it is in front of the tools, if not all. */
      front: hidden.length
        ? toLine(
            hidden.reduce(
              (points, { spot, covers }) => comeOut(points, spot, covers),
              sample(curves),
            ),
          )
        : null,
      isNetwork,
      className: `cable cable-${cable.spare ? 'spare' : colour}`,
    }
  }

  type DrawnCable = ReturnType<typeof describeCable>

  const drawPlug = (
    cable: VisibleCable,
    { plug, fits, point, isInPort, placed, scale = 1 }: DrawnCable['ends'][EndIndex],
  ) =>
    fits !== 'captive' && (
      <g
        key={plug.end}
        className={isSamePlug(selected, plug) ? 'plug selected' : 'plug'}
        data-cable={cable.id}
        data-end={plug.end}
        data-tool={cable.spare ? cable.id : undefined}
        role="button"
        tabIndex={0}
        aria-pressed={isSamePlug(selected, plug)}
        aria-label={t.cableEnd(
          nameOf(cable),
          t.end(fits, plug.end + 1),
          placed ? describePort(placed) : null,
        )}
        transform={`translate(${point.x} ${point.y}) scale(${scale})`}
        onKeyDown={onActivate(() => toggle(plug))}
      >
        {/* A small plug would be hard to take hold of. */}
        {scale < 1 && <rect className="plug-grip" x={-28} y={-26} width={56} height={56} />}
        <Plug fits={fits} pluggedIn={isInPort} />
      </g>
    )

  const drawn = cables.map(describeCable)
  const refusing = refusedPort && layout.ports.find(({ ref }) => isSamePort(ref, refusedPort))

  /** The plugs that are in a port, which every cable passes in front of. */
  const drawPlugsBehind = ({ cable, ends, className }: DrawnCable) => (
    <g key={cable.id} className={className}>
      {ends.map((end) => end.isBehind && drawPlug(cable, end))}
    </g>
  )

  /** Of a network cable, which is otherwise in front of the tools. */
  const drawCordBehind = ({ cable, path, front, isNetwork, className }: DrawnCable) =>
    isNetwork &&
    front !== null && (
      <g key={cable.id} className={className}>
        <path className="cord" d={path} />
      </g>
    )

  const drawCable = ({ cable, ends, path, front, isNetwork, className }: DrawnCable) => (
    <g key={cable.id} className={className}>
      <path
        className="cord"
        d={isNetwork ? (front ?? path) : path}
        clipPath={ends.some(({ isHidden }) => isHidden) ? 'url(#behind-rack)' : undefined}
      />
      {ends.map((end) => !end.isBehind && !end.isHidden && drawPlug(cable, end))}
    </g>
  )

  return (
    <div className="room">
      <MonitorPictures devices={[...computers, ...laptops]} renderScreen={renderScreen} />
      <svg
        className="scene"
        viewBox={`0 ${SCENE.top} ${SCENE.width} ${SCENE.height}`}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerCancel}
      >
        <clipPath id="behind-laptops">
          <path clipRule="evenodd" d={without(laptops.map(glassOf))} />
        </clipPath>
        <clipPath id="behind-rack">
          <path
            clipRule="evenodd"
            d={without([
              RACK_FRAME,
              ...layout.devices.filter(({ device }) => device.kind === 'ont'),
            ])}
          />
        </clipPath>
        <g clipPath="url(#behind-laptops)">
          <Backdrop kind={layout.kind} look={look} computers={computers} />
          {furniture}
          {layout.devices.map((placed) => !isToolKind(placed.device.kind) && drawDevice(placed))}
          {layout.ports.map(
            (placed, index) => !isToolKind(placed.deviceKind) && drawPort(placed, index),
          )}
          {drawn.map(drawPlugsBehind)}
          {drawn.map((item) => !item.isNetwork && drawCable(item))}
          {drawn.map(drawCordBehind)}
        </g>
        {/* The tools stand in front of the power cables, which would hang over their lamps. */}
        {tools.map(drawDevice)}
        {layout.ports.map(
          (placed, index) => isToolKind(placed.deviceKind) && drawPort(placed, index),
        )}
        {drawn.map((item) => item.isNetwork && drawCable(item))}
        {refusing && (
          <g transform={`translate(${refusing.x} ${refusing.y})`} aria-hidden="true">
            <g className="refusal">
              <circle r={12} />
              <path d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5" />
            </g>
          </g>
        )}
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
