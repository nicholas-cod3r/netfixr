import type {
  Connector,
  DeviceKind,
  PortRef,
  VisibleDevice,
  VisiblePort,
  TesterKind,
  ToolKind,
} from '@netfixr/engine'
import { LAPTOP_SIZE } from '../tools/LaptopShape.tsx'
import { TESTER_SIZES } from '../tools/TesterShape.tsx'
import { isToolKind, TOOL_SIZES, type ToolDeviceKind } from '../tools/tool-sizes.ts'

/** The part of the room that is always visible. Above y = 0 there is headroom for the messages. */
export const SCENE = { top: -56, width: 960, height: 596 }
export const FLOOR_Y = 440

/** The room goes on beyond the scene, so that it fills a window of any shape. */
export const BEYOND = 4000

/** Height of one rack unit, and where its three mounting holes are, as in a real 19-inch rack. */
export const RACK_UNIT = 76
export const RACK_HOLES = [6.35 / 44.45, 22.225 / 44.45, 38.1 / 44.45] as const
/** `left` and `right` are the centre lines of the rails. */
export const RACK = { left: 192, right: 768, top: 22, units: 6 }

/** What covers the room behind the rack. */
export const RACK_FRAME = {
  x: RACK.left - 34,
  y: RACK.top - 12,
  width: RACK.right - RACK.left + 68,
  height: RACK.units * RACK_UNIT + 24,
}

/** Network ports are at the front of the rack, everything about power is at the rear. */
export type RackSide = 'front' | 'rear'

/** The glass of a monitor, from the corner of its desk. */
export const GLASS = { x: 27, y: 7, width: 156, height: 87 }

export interface Point {
  readonly x: number
  readonly y: number
}

export interface Area extends Point {
  readonly width: number
  readonly height: number
}

/**
 * Converts a position on the page to one in the room. The room is centred in its box and as large as
 * fits; what remains around it is just more wall and floor.
 */
export const toScenePoint = (box: DOMRectReadOnly, client: Point): Point => {
  const scale = Math.min(box.width / SCENE.width, box.height / SCENE.height)
  return {
    x: (client.x - box.left - (box.width - SCENE.width * scale) / 2) / scale,
    y: (client.y - box.top - (box.height - SCENE.height * scale) / 2) / scale + SCENE.top,
  }
}

/** Movements shorter than this are a click, not a drag. */
export const DRAG_THRESHOLD = 6

/** Keeps a plug within reach: inside the part of the room that is visible in every window size. */
export const keepInScene = ({ x, y }: Point): Point => ({
  x: Math.min(Math.max(x, 20), SCENE.width - 20),
  y: Math.min(Math.max(y, SCENE.top + 24), SCENE.top + SCENE.height - 30),
})

/** The same for the upper left corner of a tool. */
export const keepToolInScene = (kind: ToolKind, { x, y }: Point): Point => {
  const { width, height } = TOOL_SIZES[kind]
  return {
    x: Math.min(Math.max(x, 0), SCENE.width - width),
    y: Math.min(Math.max(y, 0), SCENE.top + SCENE.height - height),
  }
}

export interface PlacedPort extends Point {
  readonly ref: PortRef
  readonly port: VisiblePort
  readonly deviceLabel: string
  readonly deviceKind: DeviceKind
  /** Smaller than 1 for a port that is drawn smaller than the others, together with the plug in it. */
  readonly scale: number
}

export interface PlacedDevice extends Point {
  readonly device: VisibleDevice
  readonly width: number
  readonly height: number
  /** Smaller than 1 for a device that is drawn smaller than its shape, together with its ports. */
  readonly scale: number
  /** A computer with everything at its rear the other way round, as its desk is right of the sockets. */
  readonly mirrored: boolean
  readonly ports: readonly PlacedPort[]
}

export interface RoomLayout {
  readonly kind: 'rack' | 'office'
  readonly devices: readonly PlacedDevice[]
  readonly ports: readonly PlacedPort[]
}

const networkConnectors = new Set<Connector>(['rj45', 'sc'])

const rackKinds = new Set<DeviceKind>(['patchPanel', 'switch', 'router', 'ups', 'powerStrip'])
/** How close a dropped plug has to be to snap into a port. */
const SNAP_DISTANCE = 24

/** Where the desk of an office is, with the sockets on the wall to the right of it, or in between two desks. */
export type DeskPlace = 'left' | 'centre' | 'bothSides'

/** How far the desk is from the left edge, and the space between the things in the room. */
const arrangements: Readonly<
  Record<Exclude<DeskPlace, 'bothSides'>, { readonly start: number; readonly gap: number }>
> = {
  left: { start: 70, gap: 40 },
  centre: { start: 330, gap: 24 },
}

/**
 * The places in a room with two desks, by kind, in the order of the devices. The second desk is mirrored, so
 * that both computers have their power cable on the side of the sockets.
 */
const betweenDesks: Readonly<Partial<Record<DeviceKind, readonly Point[]>>> = {
  workstation: [
    { x: 66, y: 160 },
    { x: 640, y: 160 },
  ],
  wallSocket: [
    { x: 419, y: 266 },
    { x: 535, y: 266 },
  ],
  powerOutlet: [{ x: 458, y: 352 }],
}

/** Position of the first port within the device, and the distance to the next one. */
interface PortRow extends Point {
  readonly gap: number
  readonly scale?: number
}

interface Shape {
  readonly width: number
  readonly height: number
  readonly ports: Readonly<Record<Connector, PortRow>>
}

const rackPorts: Shape['ports'] = {
  rj45: { x: 146, y: 46, gap: 50 },
  sc: { x: 0, y: 0, gap: 0 },
  inlet: { x: 440, y: 38, gap: 0 },
  captive: { x: 522, y: 38, gap: 0 },
  schuko: { x: 50, y: 38, gap: 63 },
  /** Far enough from the built-in cable of the power strip above, which would hang over them. */
  c13: { x: 225, y: 38, gap: 56 },
}

const rackShape: Shape = { width: 550, height: RACK_UNIT, ports: rackPorts }

const testerShape = (kind: TesterKind): Shape => {
  const { width, height, jack } = TESTER_SIZES[kind]
  return { width, height, ports: { ...rackPorts, rj45: { ...jack, gap: 0 } } }
}

const shapes: Readonly<Record<DeviceKind, Shape>> = {
  laptop: { ...LAPTOP_SIZE, ports: { ...rackPorts, rj45: { ...LAPTOP_SIZE.jack, gap: 0 } } },
  patchPanel: rackShape,
  switch: rackShape,
  router: {
    ...rackShape,
    ports: {
      ...rackPorts,
      rj45: { x: 146, y: 46, gap: 90 },
      inlet: { x: 300, y: 42, gap: 0 },
    },
  },
  ups: { ...rackShape, ports: { ...rackPorts, inlet: { x: 60, y: 38, gap: 0 } } },
  powerStrip: rackShape,
  workstation: {
    width: 300,
    height: 320,
    // The power cable is on the side of the wall sockets, so that it does not hang over the other port.
    ports: { ...rackPorts, rj45: { x: 204, y: 252, gap: 0 }, inlet: { x: 234, y: 208, gap: 0 } },
  },
  // As high as a power outlet, which is often beside it.
  wallSocket: {
    width: 132,
    height: 92,
    ports: { ...rackPorts, rj45: { x: 37, y: 62, gap: 58 } },
  },
  ont: {
    width: 138,
    height: 122,
    // The optical cable comes from above and passes at the right edge.
    ports: {
      ...rackPorts,
      rj45: { x: 26, y: 98, gap: 0 },
      inlet: { x: 70, y: 98, gap: 0 },
      sc: { x: 113, y: 98, gap: 0 },
    },
  },
  fibreEntry: {
    width: 20,
    height: 40,
    ports: { ...rackPorts, captive: { x: 10, y: 20, gap: 0 } },
  },
  printer: {
    width: 150,
    height: 100,
    ports: { ...rackPorts, rj45: { x: 77, y: 74, gap: 0 }, inlet: { x: 122, y: 74, gap: 0 } },
  },
  powerOutlet: {
    width: 128,
    height: 92,
    ports: { ...rackPorts, schuko: { x: 35, y: 57, gap: 58 } },
  },
  testerMain: testerShape('testerMain'),
  testerRemote: testerShape('testerRemote'),
}

/** A wall socket with a single jack is narrower, with the jack in the middle. */
const singleSocket: Shape = { ...shapes.wallSocket, width: 74 }

const shapeOf = ({ kind, ports }: VisibleDevice): Shape =>
  kind === 'wallSocket' && ports.length === 1 ? singleSocket : shapes[kind]

/**
 * In an office the whole room is seen, and not a rack from nearby. What is on the wall would look huge there
 * at full size. Any smaller, and its ports would be too close to each other to aim at.
 */
const OFFICE_WALL_SCALE = 0.7

const officeScaleOf = ({ kind }: VisibleDevice): number =>
  kind === 'wallSocket' || kind === 'powerOutlet' ? OFFICE_WALL_SCALE : 1

/** The middle of a computer case, from the corner of its desk. */
export const CASE_MIDDLE = 215

const place = (
  device: VisibleDevice,
  { x, y }: Point,
  { scale = 1, inMirrored = false } = {},
): PlacedDevice => {
  const mirrored = inMirrored && device.kind === 'workstation'
  const { width, height, ports } = shapeOf(device)

  const used: Record<Connector, number> = {
    rj45: 0,
    sc: 0,
    inlet: 0,
    captive: 0,
    schuko: 0,
    c13: 0,
  }

  return {
    device,
    x,
    y,
    width: width * scale,
    height: height * scale,
    scale,
    mirrored,
    ports: device.ports.map((port) => {
      const row = ports[port.connector]
      const rowX = mirrored ? 2 * CASE_MIDDLE - row.x : row.x

      return {
        ref: { deviceId: device.id, portId: port.id },
        port,
        deviceLabel: device.label,
        deviceKind: device.kind,
        scale: scale * (row.scale ?? 1),
        x: x + (rowX + used[port.connector]++ * row.gap) * scale,
        y: y + row.y * scale,
      }
    }),
  }
}

const onFloor = (kind: ToolDeviceKind, x: number): Point => ({
  x,
  y: 468 - TOOL_SIZES[kind].height,
})

/**
 * Where the tools stand until the player moves them: clear of everything else in the room, and of the tip
 * below. In an office the laptop is in front of the desk, nearer to the player than the others.
 */
const toolPlaces: Readonly<Record<'rack' | DeskPlace, Readonly<Record<ToolDeviceKind, Point>>>> = {
  rack: {
    // Lower than the others, clear of the socket that is there at the rear.
    testerMain: { x: 2, y: 418 },
    testerRemote: { x: 806, y: 452 },
    // By the wall, with the smaller half of the tester in front of it.
    laptop: { x: 787, y: 280 },
  },
  left: {
    testerMain: onFloor('testerMain', 402),
    testerRemote: onFloor('testerRemote', 580),
    laptop: { x: 60, y: 364 },
  },
  centre: {
    testerMain: onFloor('testerMain', 642),
    testerRemote: onFloor('testerRemote', 812),
    laptop: { x: 320, y: 364 },
  },
  // Nearer to the player, below the power outlet.
  bothSides: {
    testerMain: { x: 392, y: 424 },
    testerRemote: { x: 562, y: 448 },
    laptop: { x: 56, y: 364 },
  },
}

/** Where the player has put the tools, by device. */
export type ToolSpots = Readonly<Record<string, Point>>

/** On the wall. */
const besideRack: Readonly<Partial<Record<DeviceKind, Point>>> = {
  powerOutlet: { x: 14, y: 320 },
  ont: { x: 12, y: 170 },
  // At the upper edge of the scene, straight above the way to the port of the ONT.
  fibreEntry: { x: 132, y: -76 },
}

const layoutRack = (
  visible: readonly VisibleDevice[],
  side: RackSide,
  toolSpots: ToolSpots,
): RoomLayout => {
  const hasUps = visible.some((device) => device.kind === 'ups')
  const bottomUnit = RACK.units - 1
  let nextUnit = 0

  // What has to do with electricity only is out of sight at the front, and the fibre at the rear.
  const isShown = (device: VisibleDevice): boolean =>
    side === 'rear'
      ? device.kind !== 'fibreEntry'
      : device.kind !== 'powerOutlet' && device.kind !== 'powerStrip'

  const unitOf = (kind: DeviceKind): number => {
    if (kind === 'ups') {
      return bottomUnit
    }

    // Not made for a rack: it stands on its own feet, on the UPS or on the bottom.
    if (kind === 'router') {
      return hasUps ? bottomUnit - 1 : bottomUnit
    }

    // At the rear, in the free space above the router.
    if (kind === 'powerStrip') {
      return bottomUnit - 2
    }

    const unit = nextUnit
    // One unit stays free below, as room for the cables.
    nextUnit += 2
    return unit
  }

  const devices = visible.filter(isShown).map((device) => {
    if (isToolKind(device.kind)) {
      return place(device, toolSpots[device.id] ?? toolPlaces.rack[device.kind])
    }

    const spot = besideRack[device.kind]
    return spot
      ? place(device, spot)
      : place(device, { x: RACK.left + 13, y: RACK.top + unitOf(device.kind) * RACK_UNIT })
  })

  return {
    kind: 'rack',
    devices,
    ports: devices
      .flatMap((device) => device.ports)
      .filter(
        ({ port, deviceKind }) =>
          // The tools stand beside the rack, whichever way it is turned.
          isToolKind(deviceKind) ||
          (networkConnectors.has(port.connector) || deviceKind === 'fibreEntry') ===
            (side === 'front'),
      ),
  }
}

/** Rooms with a printer have to have a filing cabinet, see room-look.ts. */
const onCabinet: Point = { x: 735, y: 200 }

const layoutBothSides = (visible: readonly VisibleDevice[], toolSpots: ToolSpots): RoomLayout => {
  const devices = visible.map((device) => {
    if (isToolKind(device.kind)) {
      return place(device, toolSpots[device.id] ?? toolPlaces.bothSides[device.kind])
    }

    const index = visible.filter(({ kind }) => kind === device.kind).indexOf(device)
    const spot = betweenDesks[device.kind]?.[index]

    if (!spot) {
      throw new Error(`no place for ${device.id} in a room with two desks`)
    }

    return place(device, spot, { scale: officeScaleOf(device), inMirrored: index > 0 })
  })

  return { kind: 'office', devices, ports: devices.flatMap((device) => device.ports) }
}

export const layoutRoom = (
  visible: readonly VisibleDevice[],
  desk: DeskPlace,
  side: RackSide = 'front',
  toolSpots: ToolSpots = {},
): RoomLayout => {
  if (visible.some((device) => rackKinds.has(device.kind))) {
    return layoutRack(visible, side, toolSpots)
  }

  if (desk === 'bothSides') {
    return layoutBothSides(visible, toolSpots)
  }

  const { start, gap } = arrangements[desk]
  let roomX = start

  const devices = visible.map((device) => {
    if (isToolKind(device.kind)) {
      return place(device, toolSpots[device.id] ?? toolPlaces[desk][device.kind])
    }

    if (device.kind === 'printer') {
      return place(device, onCabinet)
    }

    const y = device.kind === 'workstation' ? 160 : 310
    const placed = place(device, { x: roomX, y }, { scale: officeScaleOf(device) })
    roomX += placed.width + gap
    return placed
  })

  return { kind: 'office', devices, ports: devices.flatMap((device) => device.ports) }
}

export const isSamePort = (a: PortRef | null, b: PortRef | null): boolean =>
  a?.deviceId === b?.deviceId && a?.portId === b?.portId

/** The closest one within reach: a tool can be put down right beside other ports. */
export const findPortNear = (layout: RoomLayout, point: Point): PlacedPort | null => {
  const distance = ({ x, y }: Point): number => Math.hypot(x - point.x, y - point.y)

  const [nearest] = layout.ports
    .filter((placed) => placed.port.connector !== 'captive' && distance(placed) <= SNAP_DISTANCE)
    .sort((a, b) => distance(a) - distance(b))

  return nearest ?? null
}
