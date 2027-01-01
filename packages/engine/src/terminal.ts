import { HOME } from './files.ts'
import { linuxPrompt, runOnLinux } from './linux-shell.ts'
import type { Device, GameState, Terminal, WaitingPing } from './model.ts'
import { findWaitingPings, stepPing, stopPing, type PingStep } from './ping.ts'
import { print } from './shell.ts'
import { findDevice } from './topology.ts'
import { runOnWindows, WINDOWS_PROMPT } from './windows-shell.ts'

/** An endless command pushes its oldest lines out, as the window of a real one does. */
export const MAX_LINES = 1000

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

/** Runs what the player has typed. An empty line only brings the next prompt. */
export const execute = (state: GameState, device: Device, input: string): GameState => {
  const [name = '', ...args] = input.trim().split(/\s+/)
  const terminal = terminalOf(state, device)
  const shell = { state, device, directory: terminal.directory, asRoot: false }
  const run = device.system === 'linux' ? runOnLinux : runOnWindows

  const {
    output,
    state: next = state,
    clear,
    exit,
    directory,
    editor,
    ping,
  } = name === '' ? print() : run(shell, name, args)

  if (exit) {
    return withTerminal(state, device, newTerminal)
  }

  const entry = { prompt: promptOf(state, device), input, output, ...(clear ? { clear } : {}) }
  return withTerminal(next, device, {
    entries: [...terminal.entries, entry],
    directory: directory ?? terminal.directory,
    ...(editor ? { editor } : {}),
    ...(ping ? { ping } : {}),
  })
}

/** Adds to what the running command has printed. Without a `ping` it has finished. */
const goOn = (state: GameState, device: Device, { output, ping }: PingStep): GameState => {
  const { entries, directory } = terminalOf(state, device)
  const last = entries.at(-1)!

  return withTerminal(state, device, {
    entries: [
      ...entries.slice(0, -1),
      { ...last, output: [...last.output, ...output].slice(-MAX_LINES) },
    ],
    directory,
    ...(ping ? { ping } : {}),
  })
}

/** Null if the ping is not waiting for that any more. */
export const advancePing = (
  state: GameState,
  { deviceId, phase, sent }: WaitingPing,
): GameState | null => {
  const waiting = findWaitingPings(state).find((item) => item.deviceId === deviceId)

  if (waiting?.phase !== phase || waiting.sent !== sent) {
    return null
  }

  const device = findDevice(state, deviceId)!
  return goOn(state, device, stepPing(state, device, terminalOf(state, device).ping!))
}

/** Stops the running command. It may have finished just before that, which is no mistake. */
export const interrupt = (state: GameState, device: Device): GameState => {
  const { ping } = terminalOf(state, device)
  return ping ? goOn(state, device, { output: stopPing(device, ping) }) : state
}
