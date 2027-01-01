import type { NetworkInput } from '@netfixr/engine'
import type { BrowserState } from '../browser/Browser.tsx'
import type { Point } from '../office/layout.ts'

/** `tickets` is only on the player's own computer. */
export const programs = ['tickets', 'settings', 'browser', 'terminal'] as const
export type Program = (typeof programs)[number]

export interface OpenWindow {
  readonly program: Program
  /** How far it has been dragged from where it opens. */
  readonly offset: Point
  readonly minimized: boolean
  readonly maximized: boolean
}

export type SettingsPage = 'devices' | 'printers' | 'network' | 'ethernet'

/**
 * What the editor is asking. `save` is the question before saving, `saveAndExit` the same on the way
 * out, and `exit` whether to save at all.
 */
export type NanoQuestion = 'save' | 'saveAndExit' | 'exit'

export interface NanoState {
  /** What has been typed over the file. */
  readonly text: string
  readonly question: NanoQuestion | null
  /** Shown until something is typed. */
  readonly message: string
}

/** What the player has done on the screen of a computer. It has no effect outside of the screen. */
export interface DesktopState {
  /** The one in front last. */
  readonly windows: readonly OpenWindow[]
  /** The ticket that has been selected in the list. */
  readonly ticketId: string | null
  /** What the settings window shows. */
  readonly page: SettingsPage
  /** What has been typed over the network settings, or null when they are not being edited. */
  readonly edit: NetworkInput | null
  /** The address of the printer that is being typed, or null when it is not being edited. */
  readonly printerEdit: string | null
  readonly browser: BrowserState
  /** The line that is being typed into the command prompt. */
  readonly input: string
  /** Null while nothing has been done with the file that is open on the command line. */
  readonly nano: NanoState | null
}

export type DesktopChange = (state: DesktopState) => DesktopState

export const newDesktop: DesktopState = {
  windows: [],
  ticketId: null,
  page: 'network',
  edit: null,
  printerEdit: null,
  browser: { address: null, router: {}, loads: 0 },
  input: '',
  nano: null,
}

/** The program that gets what is typed, if any window can be seen. */
export const findFront = ({ windows }: DesktopState): Program | undefined =>
  windows.findLast(({ minimized }) => !minimized)?.program

const without = ({ windows }: DesktopState, program: Program): readonly OpenWindow[] =>
  windows.filter((item) => item.program !== program)

/** Opens the program, or brings its window to the front. */
export const show =
  (program: Program): DesktopChange =>
  (state) => {
    const window = state.windows.find((item) => item.program === program) ?? {
      program,
      offset: { x: 0, y: 0 },
      minimized: false,
      maximized: false,
    }

    return { ...state, windows: [...without(state, program), { ...window, minimized: false }] }
  }

export const showSettings =
  (page: SettingsPage): DesktopChange =>
  (state) => ({ ...show('settings')(state), page })

export const close =
  (program: Program): DesktopChange =>
  (state) => ({ ...state, windows: without(state, program) })

const changeWindow =
  (program: Program, change: (window: OpenWindow) => Partial<OpenWindow>): DesktopChange =>
  (state) => ({
    ...state,
    windows: state.windows.map((item) =>
      item.program === program ? { ...item, ...change(item) } : item,
    ),
  })

export const minimize = (program: Program): DesktopChange =>
  changeWindow(program, () => ({ minimized: true }))

export const toggleMaximized = (program: Program): DesktopChange =>
  changeWindow(program, ({ maximized }) => ({ maximized: !maximized }))

export const moveTo = (program: Program, offset: Point): DesktopChange =>
  changeWindow(program, () => ({ offset }))

/** Closes the terminal for good. Closing its window alone leaves everything in it as it is. */
export const leaveTerminal: DesktopChange = (state) => ({ ...close('terminal')(state), input: '' })

/** That of the player's own computer, which opens the tickets by itself when it has started. */
export const newHomeDesktop = (ticketId: string | null): DesktopState => ({
  ...toggleMaximized('tickets')(show('tickets')(newDesktop)),
  ticketId,
})
