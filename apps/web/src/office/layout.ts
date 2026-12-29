import type { DeviceKind, PortRef, VisibleDevice, VisiblePort } from '@netfixr/engine'

/** The part of the room that is always visible. Above y = 0 there is headroom for the floating buttons. */
export const SCENE = { top: -56, width: 960, height: 596 }
export const FLOOR_Y = 440

/** Height of one rack unit, and where its three mounting holes are, as in a real 19-inch rack. */
export const RACK_UNIT = 80
export const RACK_HOLES = [6.35 / 44.45, 22.225 / 44.45, 38.1 / 44.45] as const
/** `left` and `right` are the centre lines of the rails. */
export const RACK = { left: 192, right: 768, top: 44, units: 5 }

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

const rackKinds = new Set<VisibleDevice['kind']>(['patchPanel', 'switch', 'router'])
/** How close a dropped plug has to be to snap into a port. */
const SNAP_DISTANCE = 24
const ROOM_GAP = 70

interface Shape {
  readonly width: number
  readonly height: number
  /** Position of the first port within the device, and the distance to the next one. */
  readonly port: Point
  readonly portGap: number
}

const rackShape: Shape = { width: 550, height: RACK_UNIT, port: { x: 146, y: 48 }, portGap: 50 }
const deskShape: Shape = { width: 300, height: 320, port: { x: 226, y: 252 }, portGap: 0 }
const socketShape: Shape = { width: 84, height: 100, port: { x: 42, y: 64 }, portGap: 0 }

const place = (device: VisibleDevice, shape: Shape, { x, y }: Point): PlacedDevice => ({
  device,
  x,
  y,
  width: shape.width,
  height: shape.height,
  ports: device.ports.map((port, index) => ({
    ref: { deviceId: device.id, portId: port.id },
    port,
    deviceLabel: device.label,
    deviceKind: device.kind,
    x: x + shape.port.x + index * shape.portGap,
    y: y + shape.port.y,
  })),
})

export const layoutRoom = (visible: readonly VisibleDevice[], mirrored: boolean): RoomLayout => {
  let rackY = RACK.top
  let roomX = 70

  const devices = visible.map((device) => {
    // Not made for a rack: it stands on the bottom, on its own feet.
    if (device.kind === 'router') {
      return place(device, rackShape, {
        x: RACK.left + 13,
        y: RACK.top + (RACK.units - 1) * RACK_UNIT,
      })
    }

    if (rackKinds.has(device.kind)) {
      const placed = place(device, rackShape, { x: RACK.left + 13, y: rackY })
      // One unit stays free below every device, as room for the cables.
      rackY += 2 * RACK_UNIT
      return placed
    }

    const [shape, y] = device.kind === 'workstation' ? [deskShape, 160] : [socketShape, 290]
    const x = mirrored ? SCENE.width - roomX - shape.width : roomX
    roomX += shape.width + ROOM_GAP
    return place(device, shape, { x, y })
  })

  return {
    kind: visible.some((device) => rackKinds.has(device.kind)) ? 'rack' : 'office',
    devices,
    ports: devices.flatMap((device) => device.ports),
  }
}

export const isSamePort = (a: PortRef | null, b: PortRef | null): boolean =>
  a?.deviceId === b?.deviceId && a?.portId === b?.portId

export const findPortNear = (layout: RoomLayout, point: Point): PlacedPort | null =>
  layout.ports.find((port) => Math.hypot(port.x - point.x, port.y - point.y) <= SNAP_DISTANCE) ??
  null
