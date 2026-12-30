import type { Device, GameState, TesterKind } from './model.ts'
import { findDevice, traceLine } from './topology.ts'

/** One half goes to each end of the line. */
const otherHalf = { testerMain: 'testerRemote', testerRemote: 'testerMain' } as const

export interface Tester extends Device {
  readonly kind: TesterKind
}

/** Testers are carried around by the player, everything else stays in its room. */
export const isTester = (device: Device): device is Tester => device.kind in otherHalf

export const WIRES = [1, 2, 3, 4, 5, 6, 7, 8] as const

/**
 * The lamps of a tester, one for each wire. A lamp lights on both halves when its wire is whole all the
 * way from one to the other.
 */
export const findLamps = (state: GameState, tester: Tester): readonly boolean[] => {
  const lines = tester.ports.map((port) =>
    traceLine(state, { deviceId: tester.id, portId: port.id }),
  )

  const line = lines.find(
    (item) => item && findDevice(state, item.far.deviceId)?.kind === otherHalf[tester.kind],
  )

  return WIRES.map((wire) => !!line && !line.brokenWires.includes(wire))
}
