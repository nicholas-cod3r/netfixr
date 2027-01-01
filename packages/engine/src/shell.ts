import type { Device, Editor, GameState, RunningPing } from './model.ts'

/** What a command has to work with. */
export interface Shell {
  readonly state: GameState
  readonly device: Device
  /** Linux only, like `asRoot`: where the player is among the files. */
  readonly directory: string
  /** Run by the administrator, whom Linux calls root. */
  readonly asRoot: boolean
}

export interface Outcome {
  readonly output: readonly string[]
  /** Present when the command has changed something outside of the terminal. */
  readonly state?: GameState
  /** Removes everything from the screen. */
  readonly clear?: true
  /** The terminal is over. The next one begins anew. */
  readonly exit?: true
  /** Where the player has gone. */
  readonly directory?: string
  /** The file that the player has opened. */
  readonly editor?: Editor
  /** The command goes on until it has sent all of its packets or is stopped. */
  readonly ping?: RunningPing
}

export type ShellCommand = (shell: Shell, args: readonly string[]) => Outcome

export const print = (...output: readonly string[]): Outcome => ({ output })
