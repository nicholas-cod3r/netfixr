import { apply, type Command, type CommandError } from './commands.ts'
import { isSolved } from './evaluate.ts'
import { createInitialState, type GameState, type Scenario } from './model.ts'
import { observe, type VisibleState } from './observe.ts'
import { fail, ok, type Result } from './result.ts'

/** Raise this whenever the same command log could lead to a different outcome than before. */
export const ENGINE_VERSION = 6

export interface SaveGame {
  readonly engineVersion: number
  readonly scenarioId: string
  readonly scenarioVersion: number
  readonly officeVersion: number
  /** Source of all randomness in a game. No rule uses it yet; it is here to keep the format stable. */
  readonly seed: number
  readonly log: readonly Command[]
}

export interface DispatchResult {
  readonly view: VisibleState
  /** Set when the command was refused; the view is then unchanged. */
  readonly error?: CommandError
}

/**
 * The only way the UI talks to a game. It is asynchronous because the engine may run in the browser
 * or on a server, and the UI must not know which.
 */
export interface GameSession {
  view(): Promise<VisibleState>
  dispatch(command: Command): Promise<DispatchResult>
  /** The player claims the ticket is fixed; resolves to whether that is true. */
  check(): Promise<{ readonly solved: boolean }>
  save(): Promise<SaveGame>
}

export type ReplayError =
  | { readonly type: 'scenarioMismatch' }
  | { readonly type: 'engineMismatch' }
  | { readonly type: 'invalidCommand'; readonly index: number; readonly reason: CommandError }

export const replay = (scenario: Scenario, save: SaveGame): Result<GameState, ReplayError> => {
  if (save.engineVersion !== ENGINE_VERSION) {
    return fail({ type: 'engineMismatch' })
  }

  if (
    save.scenarioId !== scenario.id ||
    save.scenarioVersion !== scenario.version ||
    save.officeVersion !== scenario.officeVersion
  ) {
    return fail({ type: 'scenarioMismatch' })
  }

  let state = createInitialState(scenario)

  for (const [index, command] of save.log.entries()) {
    const result = apply(state, command)

    if (!result.ok) {
      return fail({ type: 'invalidCommand', index, reason: result.error })
    }

    state = result.value
  }

  return ok(state)
}

export const createLocalSession = (scenario: Scenario, seed: number): GameSession => {
  let state = createInitialState(scenario)
  const log: Command[] = []
  return {
    view: async () => observe(state),
    dispatch: async (command) => {
      const result = apply(state, command)

      if (!result.ok) {
        return { view: observe(state), error: result.error }
      }

      state = result.value
      log.push(command)
      return { view: observe(state) }
    },
    check: async () => ({ solved: isSolved(state, scenario.goals) }),
    save: async () => ({
      engineVersion: ENGINE_VERSION,
      scenarioId: scenario.id,
      scenarioVersion: scenario.version,
      officeVersion: scenario.officeVersion,
      seed,
      log: [...log],
    }),
  }
}
