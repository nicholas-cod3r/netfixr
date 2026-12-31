import type { Cable, Connector, Device, GameState, Port } from './model.ts'
import { findDevice, findPeer } from './topology.ts'

export const connectorOf = (port: Port): Connector => port.connector ?? 'rj45'

/** What the given end of a cable can be plugged into. */
export const connectorFor = (cable: Cable['kind'], end: 0 | 1): Connector => {
  if (cable === 'patch' || cable === 'fixed') {
    return 'rj45'
  }

  if (cable === 'fibre') {
    return end === 0 ? 'captive' : 'sc'
  }

  if (cable === 'power') {
    return end === 0 ? 'schuko' : 'inlet'
  }

  return end === 0 ? 'c13' : 'captive'
}

const isInlet = (port: Port): boolean => ['inlet', 'captive'].includes(connectorOf(port))

/** A rocker switch stays in its position, with or without power. A button only starts a device. */
export const hasRocker = (device: Device): boolean => device.kind === 'powerStrip'

/**
 * Whether electricity arrives through the power cable of the device. The devices `behind` it are those
 * that it supplies: going in circles gives no power.
 */
export const isSupplied = (
  state: GameState,
  device: Device,
  behind: readonly Device[] = [],
): boolean =>
  device.ports.filter(isInlet).some((port) => {
    const outlet = findPeer(state, { deviceId: device.id, portId: port.id })
    const source = outlet && findDevice(state, outlet.deviceId)
    const chain = [...behind, device]
    return !!source && !chain.includes(source) && isRunning(state, source, chain)
  })

/**
 * A device without an inlet needs no electricity. A UPS needs none either, because of its battery.
 *
 * Simplification: the battery never runs down.
 */
export const isRunning = (
  state: GameState,
  device: Device,
  behind: readonly Device[] = [],
): boolean => {
  if (device.on === false) {
    return false
  }

  const canDoWithout = device.kind === 'ups' || !device.ports.some(isInlet)
  return canDoWithout || isSupplied(state, device, behind)
}

export const withoutKeys = <T>(record: Readonly<Record<string, T>>, keys: ReadonlySet<string>) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !keys.has(key)))

/**
 * A computer that loses power forgets what was on its screen, and stays off when power returns until
 * somebody presses its button.
 */
export const switchOffUnpowered = (state: GameState): GameState => {
  const stopped = new Set(
    state.devices.filter((device) => !isRunning(state, device)).map((device) => device.id),
  )

  return {
    ...state,
    devices: state.devices.map((device) =>
      device.on && !hasRocker(device) && stopped.has(device.id) ? { ...device, on: false } : device,
    ),
    terminals: withoutKeys(state.terminals, stopped),
    browsers: withoutKeys(state.browsers, stopped),
  }
}

export type PowerLight = 'off' | 'on' | 'battery'

const passiveKinds = new Set<Device['kind']>([
  'wallSocket',
  'fibreEntry',
  'patchPanel',
  'powerOutlet',
  'testerRemote',
])

/** The light that shows whether a device is on, or null if it has none. */
export const findPowerLight = (state: GameState, device: Device): PowerLight | null => {
  if (passiveKinds.has(device.kind)) {
    return null
  }

  if (!isRunning(state, device)) {
    return 'off'
  }

  return device.kind === 'ups' && !isSupplied(state, device) ? 'battery' : 'on'
}
