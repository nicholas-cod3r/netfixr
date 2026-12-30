export type { LinkLight } from './activity.ts'
export { apply, type Command, type CommandError, type EndIndex } from './commands.ts'
export { isSolved } from './evaluate.ts'

export {
  createInitialState,
  type Cable,
  type CableEnd,
  type Connector,
  type Device,
  type DeviceKind,
  type GameState,
  type Goal,
  type PingOutcome,
  type PortRef,
  type Scenario,
  type TerminalEntry,
  type TerminalResult,
} from './model.ts'

export {
  observe,
  type VisibleCable,
  type VisibleDevice,
  type VisiblePort,
  type VisibleState,
} from './observe.ts'

export { connectorFor, connectorOf, type PowerLight } from './power.ts'
export { fail, ok, type Result } from './result.ts'

export {
  createLocalSession,
  ENGINE_VERSION,
  replay,
  type DispatchResult,
  type GameSession,
  type ReplayError,
  type SaveGame,
} from './session.ts'

export { findCableAt, findDevice } from './topology.ts'
export { parseIp } from './address.ts'
