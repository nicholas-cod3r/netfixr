import type { Connector, DeviceKind, PortRef, VisibleDevice, VisiblePort } from '@netfixr/engine'

/** The part of the room that is always visible. Above y = 0 there is headroom for the floating buttons. */
export const SCENE = { top: -56, width: 960, height: 596 }
export const FLOOR_Y = 440

/** Height of one rack unit, and where its three mounting holes are, as in a real 19-inch rack. */
export const RACK_UNIT = 76
export const RACK_HOLES = [6.35 / 44.45, 22.225 / 44.45, 38.1 / 44.45] as const
/** `left` and `right` are the centre lines of the rails. */
export const RACK = { left: 192, right: 768, top: 22, units: 6 }

/** Network ports are at the front of the rack, everything about power is at the rear. */
export type RackSide = 'front' | 'rear'

export interface Point {
  readonly x: number
  readonly y: number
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

/** Keeps a plug within reach: inside the part of the room that is visible in every window size. */
export const keepInScene = ({ x, y }: Point): Point => ({
  x: Math.min(Math.max(x, 20), SCENE.width - 20),
  y: Math.min(Math.max(y, 24), SCENE.top + SCENE.height - 30),
})

export interface PlacedPort extends Point {
  readonly ref: PortRef
  readonly port: VisiblePort
  readonly deviceLabel: string
  readonly deviceKind: DeviceKind
}

export interface PlacedDevice extends Point {
  readonly device: VisibleDevice
  readonly width: number
  readonly height: number
  readonly ports: readonly PlacedPort[]
}

export interface RoomLayout {
  readonly kind: 'rack' | 'office'
  readonly devices: readonly PlacedDevice[]
  readonly ports: readonly PlacedPort[]
}

const rackKinds = new Set<DeviceKind>(['patchPanel', 'switch', 'router', 'ups', 'powerStrip'])
/** How close a dropped plug has to be to snap into a port. */
const SNAP_DISTANCE = 24
const ROOM_GAP = 50

/** Position of the first port within the device, and the distance to the next one. */
interface PortRow extends Point {
  readonly gap: number
}

interface Shape {
  readonly width: number
  readonly height: number
  readonly ports: Readonly<Record<Connector, PortRow>>
}

const rackPorts: Shape['ports'] = {
  rj45: { x: 146, y: 46, gap: 50 },
  inlet: { x: 440, y: 38, gap: 0 },
  captive: { x: 522, y: 38, gap: 0 },
  schuko: { x: 50, y: 38, gap: 63 },
  /** Far enough from the built-in cable of the power strip above, which would hang over them. */
  c13: { x: 225, y: 38, gap: 56 },
}

const rackShape: Shape = { width: 550, height: RACK_UNIT, ports: rackPorts }

const shapes: Readonly<Record<DeviceKind, Shape>> = {
  patchPanel: rackShape,
  switch: rackShape,
  router: { ...rackShape, ports: { ...rackPorts, inlet: { x: 300, y: 42, gap: 0 } } },
  ups: { ...rackShape, ports: { ...rackPorts, inlet: { x: 60, y: 38, gap: 0 } } },
  powerStrip: rackShape,
  workstation: {
    width: 300,
    height: 320,
    ports: { ...rackPorts, rj45: { x: 226, y: 252, gap: 0 }, inlet: { x: 196, y: 208, gap: 0 } },
  },
  wallSocket: {
    width: 84,
    height: 100,
    ports: { ...rackPorts, rj45: { x: 42, y: 64, gap: 0 } },
  },
  powerOutlet: {
    width: 128,
    height: 92,
    ports: { ...rackPorts, schuko: { x: 35, y: 57, gap: 58 } },
  },
}

const place = (device: VisibleDevice, { x, y }: Point): PlacedDevice => {
  const { width, height, ports } = shapes[device.kind]
  const used: Record<Connector, number> = { rj45: 0, inlet: 0, captive: 0, schuko: 0, c13: 0 }
  return {
    device,
    x,
    y,
    width,
    height,
    ports: device.ports.map((port) => {
      const row = ports[port.connector]
      return {
        ref: { deviceId: device.id, portId: port.id },
        port,
        deviceLabel: device.label,
        deviceKind: device.kind,
        x: x + row.x + used[port.connector]++ * row.gap,
        y: y + row.y,
      }
    }),
  }
}

const layoutRack = (visible: readonly VisibleDevice[], side: RackSide): RoomLayout => {
  const hasUps = visible.some((device) => device.kind === 'ups')
  const bottomUnit = RACK.units - 1
  let nextUnit = 0

  // What has to do with electricity only is out of sight at the front.
  const isShown = ({ kind }: VisibleDevice): boolean =>
    side === 'rear' || (kind !== 'powerOutlet' && kind !== 'powerStrip')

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

  const devices = visible.filter(isShown).map((device) =>
    device.kind === 'powerOutlet'
      ? // On the wall beside the rack.
        place(device, { x: 14, y: 320 })
      : place(device, { x: RACK.left + 13, y: RACK.top + unitOf(device.kind) * RACK_UNIT }),
  )

  return {
    kind: 'rack',
    devices,
    ports: devices
      .flatMap((device) => device.ports)
      .filter(({ port }) => (port.connector === 'rj45') === (side === 'front')),
  }
}

export const layoutRoom = (
  visible: readonly VisibleDevice[],
  mirrored: boolean,
  side: RackSide = 'front',
): RoomLayout => {
  if (visible.some((device) => rackKinds.has(device.kind))) {
    return layoutRack(visible, side)
  }

  let roomX = 70

  const devices = visible.map((device) => {
    const { width } = shapes[device.kind]
    const x = mirrored ? SCENE.width - roomX - width : roomX
    roomX += width + ROOM_GAP
    return place(device, { x, y: device.kind === 'workstation' ? 160 : 290 })
  })

  return { kind: 'office', devices, ports: devices.flatMap((device) => device.ports) }
}

export const isSamePort = (a: PortRef | null, b: PortRef | null): boolean =>
  a?.deviceId === b?.deviceId && a?.portId === b?.portId

export const findPortNear = (layout: RoomLayout, point: Point): PlacedPort | null =>
  layout.ports.find(
    ({ port, x, y }) =>
      port.connector !== 'captive' && Math.hypot(x - point.x, y - point.y) <= SNAP_DISTANCE,
  ) ?? null
