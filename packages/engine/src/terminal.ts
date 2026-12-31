import { HOME } from './files.ts'
import { linuxPrompt, runOnLinux } from './linux-shell.ts'
import type { Device, GameState, Terminal } from './model.ts'
import { runOnWindows, WINDOWS_PROMPT } from './windows-shell.ts'

const newTerminal: Terminal = { entries: [], directory: HOME }

export const terminalOf = (state: GameState, device: Device): Terminal =>
  state.terminals[device.id] ?? newTerminal

export const promptOf = (state: GameState, device: Device): string =>
  device.system === 'linux'
    ? linuxPrompt(device, terminalOf(state, device).directory)
    : WINDOWS_PROMPT

export const withTerminal = (state: GameState, { id }: Device, terminal: Terminal): GameState => ({
  ...state,
  terminals: { ...state.terminals, [id]: terminal },
})

/** Runs what the player has typed. */
export const execute = (state: GameState, device: Device, input: string): GameState => {
  const [name = '', ...args] = input.trim().split(/\s+/)
  const terminal = terminalOf(state, device)
  const run = device.system === 'linux' ? runOnLinux : runOnWindows

  const {
    output,
    state: next = state,
    clear,
    exit,
    directory,
    editor,
  } = run({ state, device, directory: terminal.directory, asRoot: false }, name, args)

  if (exit) {
    return withTerminal(state, device, newTerminal)
  }

  const entry = { prompt: promptOf(state, device), input, output, ...(clear ? { clear } : {}) }
  return withTerminal(next, device, {
    entries: [...terminal.entries, entry],
    directory: directory ?? terminal.directory,
    ...(editor ? { editor } : {}),
  })
}
