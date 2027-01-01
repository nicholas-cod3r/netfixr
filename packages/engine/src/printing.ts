import { parseIp } from './address.ts'
import type { Device, GameState, PrinterSettings, WaitingPage, WaitingPrinter } from './model.ts'
import { reach } from './network.ts'
import { isRunning, withoutKeys } from './power.ts'
import { findDevice, withDevice } from './topology.ts'

/** What a computer shows of the printer that has been added to it. */
export interface PrinterInfo {
  readonly address: string
  /** `offline`: no printer answers at that address, or it is not warm yet. The computer does not know why. */
  readonly status: 'ready' | 'offline'
  /** The pages that the printer has not got yet. */
  readonly waiting: number
}

/** The printer that the computer is set up for. It may still be getting warm. */
export const findPrinter = (state: GameState, computer: Device): Device | undefined => {
  const address = parseIp(computer.printer?.address ?? '')
  const host = address === null ? undefined : reach(state, computer, address).host
  return host?.kind === 'printer' ? host : undefined
}

const startsOf = (state: GameState, { id }: Device): number => state.starts[id] ?? 0

/** At the beginning of a game all of them have been on for long. */
const isWarm = (state: GameState, printer: Device): boolean =>
  startsOf(state, printer) === (state.warmedUp[printer.id] ?? 0)

/** The printer that takes what the computer prints now. */
const findReadyPrinter = (state: GameState, computer: Device): Device | undefined => {
  const printer = findPrinter(state, computer)
  return printer && isWarm(state, printer) ? printer : undefined
}

export const findWaitingPrinters = (state: GameState): readonly WaitingPrinter[] =>
  state.devices
    .filter(
      (device) => device.kind === 'printer' && isRunning(state, device) && !isWarm(state, device),
    )
    .map((printer) => ({
      deviceId: printer.id,
      phase: 'warmingUp',
      starts: startsOf(state, printer),
    }))

/** Null if the printer is not getting warm any more, or has been started again meanwhile. */
export const finishWarmUp = (
  state: GameState,
  { deviceId, starts }: WaitingPrinter,
): GameState | null =>
  findWaitingPrinters(state).some((item) => item.deviceId === deviceId && item.starts === starts)
    ? { ...state, warmedUp: { ...state.warmedUp, [deviceId]: starts } }
    : null

/** Simplification: the status is always up to date, as if the printer was being asked all the time. */
export const describePrinter = (state: GameState, computer: Device): PrinterInfo | undefined =>
  computer.printer && {
    address: computer.printer.address,
    status: findReadyPrinter(state, computer) ? 'ready' : 'offline',
    waiting: state.waitingPages[computer.id] ?? 0,
  }

/** Adds a printer to the computer, or takes it away with everything that waits for it. */
export const withPrinter = (
  state: GameState,
  computer: Device,
  printer: PrinterSettings | undefined,
): GameState => {
  const changed = withDevice(state, computer, { ...computer, printer })

  return printer
    ? changed
    : { ...changed, waitingPages: withoutKeys(state.waitingPages, new Set([computer.id])) }
}

/** The page gets into the queue, from which `advancePrinting` takes it. */
export const printTestPage = (state: GameState, { id }: Device): GameState => ({
  ...state,
  waitingPages: { ...state.waitingPages, [id]: (state.waitingPages[id] ?? 0) + 1 },
})

/**
 * Those on their way to a printer, one from each computer. The others stay in the queue, as a computer
 * never gives up, not even when it is restarted.
 */
export const findWaitingPages = (state: GameState): readonly WaitingPage[] =>
  state.devices.flatMap((device) =>
    state.waitingPages[device.id] && findReadyPrinter(state, device)
      ? [{ deviceId: device.id, phase: 'sendingPage', printed: state.sentPages[device.id] ?? 0 }]
      : [],
  )

/** The next page of the computer comes out of the printer. Null if that is not on its way any more. */
export const advancePrinting = (
  state: GameState,
  { deviceId, printed }: WaitingPage,
): GameState | null => {
  const isWaiting = findWaitingPages(state).some(
    (item) => item.deviceId === deviceId && item.printed === printed,
  )

  if (!isWaiting) {
    return null
  }

  const computer = findDevice(state, deviceId)!
  const printer = findPrinter(state, computer)!

  return {
    ...state,
    waitingPages: { ...state.waitingPages, [deviceId]: state.waitingPages[deviceId]! - 1 },
    sentPages: { ...state.sentPages, [deviceId]: printed + 1 },
    printedPages: {
      ...state.printedPages,
      [printer.id]: [...(state.printedPages[printer.id] ?? []), computer.label],
    },
  }
}

export const discardPages = (state: GameState, { id }: Device): GameState => ({
  ...state,
  printedPages: withoutKeys(state.printedPages, new Set([id])),
})
