import type { Device, GameState, OntPhase, WaitingOnt } from './model.ts'
import { connectorOf, isRunning } from './power.ts'
import { findDevice, findPeer } from './topology.ts'

/** Whether the light of the internet provider arrives. */
const hasSignal = (state: GameState, ont: Device): boolean =>
  ont.ports.some((port) => {
    const peer =
      connectorOf(port) === 'sc' && findPeer(state, { deviceId: ont.id, portId: port.id })

    return peer && findDevice(state, peer.deviceId)?.kind === 'fibreEntry'
  })

const mapOnts = (
  state: GameState,
  phaseOf: (before: OntPhase | undefined, signal: boolean) => OntPhase,
): GameState => ({
  ...state,
  onts: Object.fromEntries(
    state.devices
      .filter((device) => device.kind === 'ont' && isRunning(state, device))
      .map((ont) => [ont.id, phaseOf(state.onts[ont.id], hasSignal(state, ont))]),
  ),
})

/** At the beginning of a game nobody has to wait: everything has been on for long. */
export const startOnts = (state: GameState): GameState =>
  mapOnts(state, (_before, signal) => (signal ? 'online' : 'lost'))

/** What electricity and light, or the lack of them, bring about at once. */
export const settleOnts = (state: GameState): GameState =>
  mapOnts(state, (before = 'starting', signal) => {
    if (before === 'starting') {
      return before
    }

    if (!signal) {
      return 'lost'
    }

    return before === 'lost' ? 'registering' : before
  })

export const findWaitingOnts = (state: GameState): readonly WaitingOnt[] =>
  Object.entries(state.onts).flatMap(([deviceId, phase]) =>
    phase === 'starting' || phase === 'registering' ? [{ deviceId, phase }] : [],
  )

/** The ONT has done what it was busy with. Null if it is not busy with that any more. */
export const advanceOnt = (state: GameState, { deviceId, phase }: WaitingOnt): GameState | null =>
  state.onts[deviceId] === phase
    ? {
        ...state,
        // Without a signal it does not get as far as registering, see `settleOnts`.
        onts: { ...state.onts, [deviceId]: phase === 'starting' ? 'registering' : 'online' },
      }
    : null
