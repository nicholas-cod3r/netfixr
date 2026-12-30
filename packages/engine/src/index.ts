export type { LinkLight } from './activity.ts'

export {
  apply,
  type Command,
  type CommandError,
  type EndIndex,
  type LineFault,
} from './commands.ts'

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
  type NetworkInfo,
  type PingOutcome,
  type PortRef,
  type Scenario,
  type TerminalEntry,
  type TerminalResult,
  type TesterKind,
  type ToolKind,
} from './model.ts'

export {
  observe,
  type VisibleCable,
  type VisibleDesktop,
  type VisibleDevice,
  type VisiblePort,
  type VisibleState,
  type VisibleTool,
} from './observe.ts'

export type { NetworkInput } from './network-settings.ts'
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

export { isTester } from './tester.ts'
export { findCableAt, findDevice } from './topology.ts'
export { parseIp } from './address.ts'
